import { shopifyGraphql } from "./_shared.js";
import { normalizeSize } from "./_products.js";

// Shopify is the source of truth for products, descriptions, prices and stock
// when SHOPIFY_CATALOG_SOURCE=shopify. Everything here uses the Storefront API
// (read-only), so no Admin credentials are needed.

const CATEGORIES = ["world", "club", "retro", "kids"];
const SIZE_ORDER = ["24", "26", "28", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
const NEW_ARRIVAL_DAYS = 14;
const CACHE_MS = 30 * 1000;

const CATALOG_QUERY = `
  query JerseysFrmJBCatalog($first: Int!, $after: String) {
    products(first: $first, after: $after, sortKey: CREATED_AT, reverse: true) {
      pageInfo { hasNextPage endCursor }
      nodes {
        id handle title description descriptionHtml productType tags createdAt updatedAt availableForSale
        depopUrl: metafield(namespace: "custom", key: "depop_url") { value }
        images(first: 10) { nodes { url altText } }
        variants(first: 50) {
          nodes {
            id title availableForSale quantityAvailable
            price { amount }
            compareAtPrice { amount }
            selectedOptions { name value }
          }
        }
      }
    }
  }
`;

const PRODUCT_BY_HANDLE_QUERY = `
  query JerseysFrmJBProduct($handle: String!) {
    product(handle: $handle) {
      id handle title
      variants(first: 50) {
        nodes {
          id title availableForSale quantityAvailable
          selectedOptions { name value }
        }
      }
    }
  }
`;

const VARIANT_QUERY = `
  query JerseysFrmJBVariant($id: ID!) {
    node(id: $id) {
      ... on ProductVariant {
        id availableForSale quantityAvailable
        selectedOptions { name value }
      }
    }
  }
`;

export function catalogFromShopify(env = {}) {
  return String(env.SHOPIFY_CATALOG_SOURCE || "").trim().toLowerCase() === "shopify";
}

function variantSize(variant) {
  const option = (variant.selectedOptions || []).find(item => /^size$/i.test(String(item.name || "")))
    || (variant.selectedOptions || [])[0];
  return normalizeSize(option?.value || variant.title);
}

// quantityAvailable is null when the token lacks inventory-read access; fall
// back to Shopify's own availableForSale flag so the site still works.
export function variantStock(variant = {}) {
  if (!variant.availableForSale) return 0;
  const quantity = Number(variant.quantityAvailable);
  return Number.isFinite(quantity) ? Math.max(0, Math.floor(quantity)) : 1;
}

function tagSet(product) {
  return new Set((product.tags || []).map(tag => String(tag).trim().toLowerCase()));
}

function categoryFor(product, tags) {
  const fromTag = CATEGORIES.find(category => tags.has(category));
  if (fromTag) return fromTag;
  const type = String(product.productType || "").trim().toLowerCase();
  return CATEGORIES.includes(type) ? type : "club";
}

// Optional per-jersey Depop listing, stored in Shopify as the product
// metafield custom.depop_url (needs Storefront access turned on). Only real
// https depop.com links are accepted.
export function depopLink(value = "") {
  try {
    const url = new URL(String(value || "").trim());
    return url.protocol === "https:" && /(^|\.)depop\.com$/i.test(url.hostname) ? url.href : "";
  } catch {
    return "";
  }
}

export function mapShopifyProduct(product, index = 0, now = Date.now()) {
  const tags = tagSet(product);
  const variants = (product.variants?.nodes || [])
    .map(variant => ({ variant, size: variantSize(variant) }))
    .filter(entry => entry.size);
  const sizes = {};
  const stock = {};
  const variantIds = {};
  for (const { variant, size } of variants) {
    variantIds[size] = variant.id;
    if (variantStock(variant) > 0) { sizes[size] = 1; stock[size] = variantStock(variant); }
  }
  const sizeLabel = SIZE_ORDER.filter(size => sizes[size]).join(", ");
  const available = Object.keys(sizes).length > 0;
  const priced = variants
    .filter(({ variant }) => !available || variantStock(variant) > 0)
    .map(({ variant }) => ({
      price: Number(variant.price?.amount),
      compareAt: Number(variant.compareAtPrice?.amount)
    }))
    .filter(entry => Number.isFinite(entry.price));
  const price = priced.length ? Math.min(...priced.map(entry => entry.price)) : 0;
  // "Was" price shown crossed out: only when Shopify has a compare-at price above the sale price.
  const compareAts = priced
    .filter(entry => entry.price === price && Number.isFinite(entry.compareAt) && entry.compareAt > price)
    .map(entry => entry.compareAt);
  const compareAtPrice = compareAts.length ? Math.max(...compareAts) : null;
  const created = Date.parse(product.createdAt || "");
  const isNew = tags.has("new") || tags.has("new-arrival")
    || (Number.isFinite(created) && now - created < NEW_ARRIVAL_DAYS * 86400000);
  return {
    id: product.handle,
    shopify_product_id: product.id,
    category: categoryFor(product, tags),
    name: product.title,
    description: String(product.description || "").trim(),
    description_html: product.descriptionHtml || "",
    stock,
    size: sizeLabel,
    sizes,
    variant_ids: variantIds,
    base_price: price,
    website_price: price,
    price,
    compare_at_price: compareAtPrice,
    available,
    featured: tags.has("featured"),
    featured_order: 0,
    sort_order: index,
    photos: (product.images?.nodes || []).map(image => ({
      src: image.url,
      alt: image.altText || product.title
    })),
    links: depopLink(product.depopUrl?.value) ? { depop: depopLink(product.depopUrl.value) } : {},
    platform_prices: {},
    new_arrival: isNew,
    date_added: String(product.createdAt || "").slice(0, 10),
    updated_at: product.updatedAt || ""
  };
}

let cached = { at: 0, items: null, key: "" };

export function resetCatalogCache() {
  cached = { at: 0, items: null, key: "" };
}

export async function fetchShopifyCatalog(env, options = {}) {
  const key = String(env.SHOPIFY_STORE_DOMAIN || "");
  const now = options.now || Date.now();
  if (!options.fresh && cached.items && cached.key === key && now - cached.at < CACHE_MS) return cached.items;
  const products = [];
  let after = null;
  for (let page = 0; page < 5; page += 1) {
    const data = await shopifyGraphql(env, "storefront", CATALOG_QUERY, { first: 50, after }, options);
    products.push(...(data.products?.nodes || []));
    if (!data.products?.pageInfo?.hasNextPage) break;
    after = data.products.pageInfo.endCursor;
  }
  const items = products
    .map((product, index) => mapShopifyProduct(product, index, now))
    .sort((a, b) => Number(b.available) - Number(a.available) || a.sort_order - b.sort_order);
  cached = { at: now, items, key };
  return items;
}

// The product pages, sitemap and product feeds were written against database
// rows, so Shopify items are converted into that same row shape.
export function itemToRow(item) {
  return {
    id: item.id,
    category: item.category,
    name: item.name,
    size: item.size,
    sizes_json: JSON.stringify(item.stock || {}),
    base_price: item.price,
    quantity: Object.values(item.stock || {}).reduce((sum, value) => sum + value, 0),
    photos: JSON.stringify(item.photos || []),
    links: JSON.stringify(item.links || {}),
    updated_at: item.updated_at,
    depop_price: null,
    ebay_price: null,
    facebook_price: null,
    website_price: item.price,
    compare_at_price: item.compare_at_price ?? null,
    shopify_pilot_enabled: 1,
    shopify_product_id: item.shopify_product_id,
    shopify_variants_json: JSON.stringify(Object.entries(item.variant_ids || {}).map(([size, variant_id]) => ({ size, variant_id }))),
    description: item.description || ""
  };
}

export async function shopifyRows(env, options = {}) {
  return (await fetchShopifyCatalog(env, options)).map(itemToRow);
}

export async function shopifyRowById(env, id, options = {}) {
  return (await shopifyRows(env, options)).find(row => row.id === id) || null;
}

// Checkout lookups: handle + size -> variant, always fresh (never cached).
export async function shopifyVariantForSize(env, handle, size, options = {}) {
  const data = await shopifyGraphql(env, "storefront", PRODUCT_BY_HANDLE_QUERY, { handle }, options);
  const product = data.product;
  if (!product) return null;
  const match = (product.variants?.nodes || []).find(variant => variantSize(variant) === size);
  if (!match) return null;
  return { variantId: match.id, available: variantStock(match), productId: product.id, handle: product.handle };
}

export async function shopifyVariantStock(env, variantId, options = {}) {
  const data = await shopifyGraphql(env, "storefront", VARIANT_QUERY, { id: variantId }, options);
  return data.node ? variantStock(data.node) : 0;
}
