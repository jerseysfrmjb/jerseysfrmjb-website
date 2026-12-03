import { catalogFromShopify, fetchShopifyCatalog } from "../shopify/_catalog.js";

// When SHOPIFY_CATALOG_SOURCE=shopify, the admin tools (Facebook posts,
// Pinterest, Inventory Planner, Sales, catalog health, exports) read jerseys
// from Shopify instead of the old D1 inventory table. Each helper returns null
// when catalog mode is off, so callers keep their original D1 query.

const SHOPIFY_IMAGE_ORIGIN = "https://cdn.shopify.com";

export const SHOPIFY_STOCK_NOTE = "Sale saved. Stock lives in Shopify now, so update the quantity there (Shopify orders update it automatically).";

// Same column names as a D1 inventory row, so existing admin code keeps working.
export function adminRowFromItem(item) {
  const stock = item.stock || {};
  return {
    id: item.id,
    category: item.category,
    name: item.name,
    size: item.size,
    sizes_json: JSON.stringify(stock),
    price: item.price,
    base_price: item.price,
    quantity: Object.values(stock).reduce((sum, value) => sum + value, 0),
    featured: item.featured ? 1 : 0,
    featured_order: item.featured_order || 0,
    sort_order: item.sort_order,
    photos: JSON.stringify(item.photos || []),
    links: "{}",
    new_arrival: item.new_arrival ? 1 : 0,
    date_added: item.date_added || "",
    updated_at: item.updated_at || ""
  };
}

export async function adminCatalogRows(env, options = {}) {
  if (!catalogFromShopify(env)) return null;
  return (await fetchShopifyCatalog(env, options)).map(adminRowFromItem);
}

// Single-product lookups skip the cache so sold-out checks use live stock.
// Returns undefined when catalog mode is off, null when the handle is unknown.
export async function adminCatalogRowById(env, id) {
  if (!catalogFromShopify(env)) return undefined;
  const rows = await adminCatalogRows(env, { fresh: true });
  return rows.find(row => row.id === String(id || "")) || null;
}

// Product photos are either on the website itself or on Shopify's image CDN.
export function trustedImageUrl(siteOrigin, source) {
  const text = String(source || "").trim();
  if (!text) return "";
  try {
    const url = new URL(text, `${siteOrigin}/`);
    if (url.protocol !== "https:") return "";
    return url.origin === siteOrigin || url.origin === SHOPIFY_IMAGE_ORIGIN ? url.toString() : "";
  } catch {
    return "";
  }
}
