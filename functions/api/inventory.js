import { ensureInventory } from "./_inventorySeed.js";
import { catalogFromShopify, fetchShopifyCatalog } from "./shopify/_catalog.js";


function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate"
    }
  });
}
const SIZE_ORDER = ["24", "26", "28", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
const PUBLIC_PLATFORM_NAMES = ["Depop", "eBay", "Facebook", "Local", "Other"];
const SIZE_WORDS = [
  ["24", /\b24\b/],
  ["28", /\b28\b/],
  ["26", /\b26\b/],
  ["4XL", /4\s*x\s*l/i],
  ["3XL", /3\s*x\s*l/i],
  ["2XL", /2\s*x\s*l|xxl/i],
  ["XL", /\bxl\b|extra\s+large/i],
  ["L", /\bl\b|\blarge\b/i],
  ["M", /\bm\b|\bmedium\b/i],
  ["S", /\bs\b|\bsmall\b/i]
];

function parseJson(value, fallback) {
  try { return JSON.parse(value || ""); } catch (error) { return fallback; }
}

function normalizeSizes(raw = {}, fallbackSize = "", fallbackQuantity = 0) {
  const sizes = {};
  for (const size of SIZE_ORDER) {
    const qty = Math.max(0, Math.floor(Number(raw?.[size] || 0)));
    if (qty > 0) sizes[size] = qty;
  }
  if (!Object.keys(sizes).length && Number(fallbackQuantity) > 0) {
    const matches = SIZE_WORDS.filter(([, pattern]) => pattern.test(String(fallbackSize))).map(([size]) => size);
    if (matches.length) {
      const base = Math.max(1, Math.floor(Number(fallbackQuantity) / matches.length));
      for (const size of matches) sizes[size] = base;
    }
  }
  return sizes;
}

function sizesLabel(sizes, fallbackSize = "") {
  const active = SIZE_ORDER.filter(size => Number(sizes[size]) > 0);
  return active.length ? active.join(", ") : fallbackSize;
}

function totalQuantity(sizes, fallbackQuantity = 0) {
  const total = SIZE_ORDER.reduce((sum, size) => sum + Math.max(0, Math.floor(Number(sizes[size] || 0))), 0);
  return total || Math.max(0, Math.floor(Number(fallbackQuantity || 0)));
}

function publicPlatformPrices(value) {
  const savedPrices = parseJson(value, {});
  return Object.fromEntries(PUBLIC_PLATFORM_NAMES.flatMap(platform => {
    const price = savedPrices?.[platform];
    if (price === null || price === undefined || String(price).trim() === "") return [];
    const amount = Number(price);
    return Number.isFinite(amount) && amount >= 0 ? [[platform, amount]] : [];
  }));
}

function parseItem(row) {
  const sizes = normalizeSizes(parseJson(row.sizes_json, {}), row.size, row.quantity);
  const availableSizes = Object.fromEntries(Object.keys(sizes).filter(size => Number(sizes[size]) > 0).map(size => [size, 1]));
  const available = totalQuantity(sizes, row.quantity) > 0;
  return {
    id: row.id,
    category: row.category,
    name: row.name,
    size: sizesLabel(sizes, row.size),
    sizes: availableSizes,
    base_price: row.price,
    website_price: row.website_price,
    price: row.website_price ?? row.price,
    available,
    featured: Boolean(row.featured),
    featured_order: row.featured_order || 0,
    sort_order: row.sort_order,
    photos: parseJson(row.photos, []),
    links: parseJson(row.links, {}),
    platform_prices: publicPlatformPrices(row.platform_prices_json),
    new_arrival: Boolean(row.new_arrival),
    date_added: row.date_added || "",
    updated_at: row.updated_at
  };
}

async function getSetting(env, key, fallback = "") {
  const row = await env.DB.prepare("SELECT value FROM site_settings WHERE key = ?").bind(key).first();
  return row?.value ?? fallback;
}

// When SHOPIFY_CATALOG_SOURCE=shopify, Shopify (not the D1 table) is the source
// of truth for products, descriptions, prices and stock.
async function shopifyInventoryResponse(env, request) {
  try {
    let items = await fetchShopifyCatalog(env);
    const url = new URL(request.url);
    const category = url.searchParams.get("category");
    if (category) items = items.filter(item => item.category === category);
    if (url.searchParams.get("featured") === "true") items = items.filter(item => item.featured);
    let settings = {};
    if (env.DB) {
      try {
        const rows = await env.DB.prepare("SELECT key, value FROM site_settings").all();
        settings = Object.fromEntries((rows.results || []).map(row => [row.key, row.value]));
      } catch (error) {
        settings = {};
      }
    }
    return json({ items, settings, updated_at: settings.inventory_updated_at || "" });
  } catch (error) {
    return json({ error: "The jersey catalog is temporarily unavailable." }, 502);
  }
}

export async function onRequestGet({ env, request }) {
  if (catalogFromShopify(env)) return shopifyInventoryResponse(env, request);
  if (!env.DB) {
    return json({ error: "D1 binding missing" }, 503);
  }

  await ensureInventory(env);

  const url = new URL(request.url);
  const category = url.searchParams.get("category");
  const featured = url.searchParams.get("featured");
  const params = [];
  const where = [];
  let order = "ORDER BY CASE WHEN inventory.quantity > 0 THEN 0 ELSE 1 END, inventory.sort_order, inventory.name";

  if (category) {
    where.push("inventory.category = ?");
    params.push(category);
  }

  if (featured === "true") {
    where.push("inventory.featured = 1");
    const hideSoldOut = (await getSetting(env, "hide_sold_out_featured", "false")) === "true";
    if (hideSoldOut) where.push("inventory.quantity > 0");
    order = "ORDER BY CASE WHEN inventory.featured_order BETWEEN 1 AND 3 THEN inventory.featured_order ELSE 999 END, inventory.sort_order, inventory.name";
  }

  const sql = `
    SELECT
      inventory.*,
      website_prices.price AS website_price,
      (
        SELECT json_group_object(platform, price)
        FROM product_platform_prices
        WHERE product_id = inventory.id
          AND platform IN ('Depop', 'eBay', 'Facebook', 'Local', 'Other')
          AND price IS NOT NULL
      ) AS platform_prices_json
    FROM inventory
    LEFT JOIN product_platform_prices AS website_prices
      ON website_prices.product_id = inventory.id
      AND website_prices.platform = 'Website'
    ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ${order}
  `;
  const result = await env.DB.prepare(sql).bind(...params).all();
  const settingsResult = await env.DB.prepare("SELECT key, value FROM site_settings").all();
  const settings = Object.fromEntries((settingsResult.results || []).map(row => [row.key, row.value]));
  return json({ items: result.results.map(parseItem), settings, updated_at: settings.inventory_updated_at || "" });
}




