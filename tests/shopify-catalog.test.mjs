import assert from "node:assert/strict";
import test from "node:test";

import { fetchShopifyCatalog, mapShopifyProduct, resetCatalogCache } from "../functions/api/shopify/_catalog.js";
import { onRequestGet as inventoryGet } from "../functions/api/inventory.js";
import { onRequestPost as cartPost } from "../functions/api/shopify/cart.js";
import { onRequestGet as productPageGet } from "../functions/products/[slug].js";
import { onRequestGet as sitemapGet } from "../functions/sitemap.xml.js";
import { catalogResponse } from "../functions/api/catalog/_products.js";

const ENV = {
  SHOPIFY_STORE_DOMAIN: "example-store.myshopify.com",
  SHOPIFY_API_VERSION: "2026-07",
  SHOPIFY_STOREFRONT_ACCESS_TOKEN: "test-storefront-token",
  SHOPIFY_CATALOG_SOURCE: "shopify",
  SHOPIFY_CHECKOUT_ENABLED: "true"
};

const PRODUCT = {
  id: "gid://shopify/Product/1",
  handle: "club-arsenal-saka-home",
  title: "Saka #7 | Arsenal Home",
  description: "My real description of this jersey, condition and fit.",
  descriptionHtml: "<p>My real description.</p>",
  productType: "Jersey",
  tags: ["Club", "featured"],
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-02T00:00:00Z",
  availableForSale: true,
  images: { nodes: [{ url: "https://cdn.shopify.com/a.jpg", altText: null }] },
  variants: { nodes: [
    { id: "gid://shopify/ProductVariant/11", title: "S", availableForSale: true, quantityAvailable: 0, price: { amount: "55.0" }, selectedOptions: [{ name: "Size", value: "S" }] },
    { id: "gid://shopify/ProductVariant/12", title: "M", availableForSale: true, quantityAvailable: 2, price: { amount: "55.0" }, selectedOptions: [{ name: "Size", value: "M" }] },
    { id: "gid://shopify/ProductVariant/13", title: "XL", availableForSale: false, quantityAvailable: 0, price: { amount: "60.0" }, selectedOptions: [{ name: "Size", value: "XL" }] }
  ] }
};

function mockShopify(handlers = {}) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const { query, variables } = JSON.parse(init.body);
    const name = query.match(/(?:query|mutation)\s+(\w+)/)?.[1];
    calls.push({ name, variables });
    const data = handlers[name]?.(variables);
    return new Response(JSON.stringify({ data: data ?? {} }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return calls;
}

test("admin analytics names Shopify-only jerseys from the catalog", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { createHash } = await import("node:crypto");
  const { onRequestGet: analyticsGet } = await import("../functions/api/admin/analytics.js");
  const sqlite = new DatabaseSync(":memory:");
  const wrap = (sql, values = []) => ({
    sql,
    values,
    bind: (...next) => wrap(sql, next),
    run: async () => { sqlite.prepare(sql).run(...values); return { success: true, meta: {} }; },
    first: async () => sqlite.prepare(sql).get(...values) || null,
    all: async () => ({ results: sqlite.prepare(sql).all(...values) })
  });
  const DB = {
    prepare: sql => wrap(sql),
    exec: async sql => sqlite.exec(sql),
    batch: async statements => statements.map(item => ({ results: sqlite.prepare(item.sql).all(...(item.values || [])) }))
  };
  const env = { ...ENV, DB, ADMIN_PASSWORD: "test", ADMIN_SESSION_SECRET: "secret" };
  const request = () => new Request("https://jerseysfrmjb.com/api/admin/analytics?range=30d", {
    headers: { Cookie: `jb_admin=${createHash("sha256").update("test:secret").digest("hex")}` }
  });
  // Prime schemas, then record two views of a Shopify-only jersey.
  resetCatalogCache();
  mockShopify({ JerseysFrmJBCatalog: () => ({ products: { pageInfo: { hasNextPage: false }, nodes: [PRODUCT] } }) });
  assert.equal((await analyticsGet({ request: request(), env })).status, 200);
  for (let index = 0; index < 2; index += 1) {
    sqlite.prepare("INSERT INTO analytics_events (event_type, product_id, visitor_id, session_id, occurred_at) VALUES ('product_view', ?, 'v1', 's1', datetime('now'))")
      .run(PRODUCT.handle);
  }
  const data = await (await analyticsGet({ request: request(), env })).json();
  const saka = data.products.find(item => item.id === PRODUCT.handle);
  assert.ok(saka, "the Shopify jersey appears in analytics products");
  assert.equal(saka.name, PRODUCT.title);
  assert.equal(saka.views, 2);
  assert.equal(saka.quantity, 2);
  assert.equal(data.product_lists.most_viewed[0].name, PRODUCT.title);
  assert.equal(data.funnel.products.find(item => String(item.id) === PRODUCT.handle)?.views, 2);
});

test("a Shopify depop_url metafield becomes the jersey's Depop link", () => {
  const withLink = mapShopifyProduct({ ...PRODUCT, depopUrl: { value: "https://www.depop.com/products/jerseysfrmjb-saka-arsenal/" } });
  assert.deepEqual(withLink.links, { depop: "https://www.depop.com/products/jerseysfrmjb-saka-arsenal/" });
  assert.deepEqual(mapShopifyProduct({ ...PRODUCT, depopUrl: { value: "https://evil.example/depop.com" } }).links, {});
  assert.deepEqual(mapShopifyProduct({ ...PRODUCT, depopUrl: { value: "http://www.depop.com/x" } }).links, {});
  assert.deepEqual(mapShopifyProduct(PRODUCT).links, {});
});

test("maps a Shopify product into the storefront item shape", () => {
  const item = mapShopifyProduct(PRODUCT, 0, Date.parse("2026-06-01"));
  assert.equal(item.id, "club-arsenal-saka-home");
  assert.equal(item.category, "club");
  assert.deepEqual(item.sizes, { M: 1 });
  assert.equal(item.size, "M");
  assert.equal(item.available, true);
  assert.equal(item.price, 55);
  assert.equal(item.featured, true);
  assert.equal(item.new_arrival, false);
  assert.equal(item.photos[0].alt, "Saka #7 | Arsenal Home");
  assert.equal(item.variant_ids.M, "gid://shopify/ProductVariant/12");
});

test("sold-out product is unavailable and sorted last", async () => {
  resetCatalogCache();
  const soldOut = { ...PRODUCT, id: "gid://shopify/Product/2", handle: "sold", variants: { nodes: [PRODUCT.variants.nodes[2]] } };
  mockShopify({ JerseysFrmJBCatalog: () => ({ products: { pageInfo: { hasNextPage: false }, nodes: [soldOut, PRODUCT] } }) });
  const items = await fetchShopifyCatalog(ENV, { fresh: true });
  assert.deepEqual(items.map(item => [item.id, item.available]), [["club-arsenal-saka-home", true], ["sold", false]]);
});

test("inventory endpoint serves Shopify items with filters and no D1", async () => {
  resetCatalogCache();
  mockShopify({ JerseysFrmJBCatalog: () => ({ products: { pageInfo: { hasNextPage: false }, nodes: [PRODUCT] } }) });
  const response = await inventoryGet({ env: ENV, request: new Request("https://x.test/api/inventory?category=retro") });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).items, []);
  const featured = await inventoryGet({ env: ENV, request: new Request("https://x.test/api/inventory?featured=true") });
  assert.equal((await featured.json()).items.length, 1);
});

test("inventory endpoint reports a Shopify outage instead of stale data", async () => {
  resetCatalogCache();
  globalThis.fetch = async () => new Response("{}", { status: 503 });
  const response = await inventoryGet({ env: { ...ENV, SHOPIFY_STORE_DOMAIN: "other.myshopify.com" }, request: new Request("https://x.test/api/inventory") });
  assert.equal(response.status, 502);
});

function cartRequest(body) {
  return new Request("https://x.test/api/shopify/cart", { method: "POST", body: JSON.stringify(body) });
}

test("cart resolves handle + size to a Shopify variant and refuses sold-out sizes", async () => {
  const calls = mockShopify({
    JerseysFrmJBProduct: ({ handle }) => ({ product: handle === PRODUCT.handle ? PRODUCT : null }),
    JerseysFrmJBCartCreate: ({ input }) => ({
      cartCreate: { userErrors: [], cart: { id: "gid://shopify/Cart/c1", checkoutUrl: "https://shop.example.com/checkout/c1", totalQuantity: 1, cost: { subtotalAmount: { amount: "55.0", currencyCode: "USD" }, totalAmount: { amount: "55.0", currencyCode: "USD" } }, lines: { nodes: [{ id: "line1", quantity: 1, cost: { totalAmount: { amount: "55.0", currencyCode: "USD" } }, merchandise: { id: input.lines[0].merchandiseId, title: "M", sku: "", product: { title: PRODUCT.title }, image: null } }] } } }
    })
  });
  const ok = await cartPost({ env: ENV, request: cartRequest({ action: "create", product_id: PRODUCT.handle, size: "M", quantity: 1 }) });
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.cart.id, "gid://shopify/Cart/c1");
  assert.equal(calls.find(call => call.name === "JerseysFrmJBCartCreate").variables.input.lines[0].merchandiseId, "gid://shopify/ProductVariant/12");

  const soldOut = await cartPost({ env: ENV, request: cartRequest({ action: "create", product_id: PRODUCT.handle, size: "XL", quantity: 1 }) });
  assert.equal(soldOut.status, 502);
  assert.match((await soldOut.json()).error, /sold out/i);

  const tooMany = await cartPost({ env: ENV, request: cartRequest({ action: "create", product_id: PRODUCT.handle, size: "M", quantity: 5 }) });
  assert.match((await tooMany.json()).error, /no longer available/i);

  const missing = await cartPost({ env: ENV, request: cartRequest({ action: "create", product_id: "nope", size: "M", quantity: 1 }) });
  assert.match((await missing.json()).error, /not available/i);
});

test("checkout probe reports catalog_live only when Shopify is the catalog", async () => {
  const live = await cartPost({ env: ENV, request: cartRequest({ action: "get" }) });
  assert.equal(live.status, 200);
  assert.deepEqual(await live.json(), { cart: null, catalog_live: true });

  // Old setup: checkout switched on but catalog mode off (product pages stay Depop only).
  const { SHOPIFY_CATALOG_SOURCE, ...checkoutOnly } = ENV;
  const legacy = await cartPost({ env: { ...checkoutOnly, DB: {} }, request: cartRequest({ action: "get" }) });
  assert.equal(legacy.status, 200);
  assert.deepEqual(await legacy.json(), { cart: null, catalog_live: false });
});

test("shopify-cart.js only swaps the wording when catalog_live is true", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../shopify-cart.js", import.meta.url), "utf8");
  assert.match(source, /data\.catalog_live !== true\) return;/);
});

test("admin hides D1 inventory tools and Shopify sync in catalog mode", async () => {
  const { readFile } = await import("node:fs/promises");
  const adminJs = await readFile(new URL("../admin.js", import.meta.url), "utf8");
  const adminApi = await readFile(new URL("../functions/api/admin/inventory.js", import.meta.url), "utf8");
  assert.match(adminApi, /catalog_source: catalogFromShopify\(env\) \? "shopify" : "d1"/);
  assert.match(adminJs, /if \(data\.catalog_source === "shopify"\) applyShopifyCatalogMode/);
  assert.match(adminJs, /SHOPIFY_MANAGED_TABS = \["inventory", "bulk"\]/);
  assert.match(adminJs, /"data-shopify-sync-all"/);
  assert.match(adminJs, /section\.dataset\.adminSection !== tab \|\| section\.hasAttribute\("data-shopify-managed"\)/);
});

const PRODUCT_WITH_PHOTOS = { ...PRODUCT, images: { nodes: [
  { url: "https://cdn.shopify.com/s/files/front-abc.jpg", altText: "Saka front" },
  { url: "https://cdn.shopify.com/s/files/back-abc.jpg", altText: "Saka back" }
] } };
const catalogHandler = { JerseysFrmJBCatalog: () => ({ products: { pageInfo: { hasNextPage: false }, nodes: [PRODUCT_WITH_PHOTOS] } }) };

test("product page renders from Shopify with the real description and checkout, no database", async () => {
  resetCatalogCache();
  mockShopify(catalogHandler);
  const response = await productPageGet({ env: ENV, params: { slug: PRODUCT.handle }, request: new Request("https://jerseysfrmjb.com/products/" + PRODUCT.handle) });
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /My real description of this jersey/);
  assert.match(html, /data-shopify-add/);
  assert.match(html, /cdn\.shopify\.com\/s\/files\/front-abc\.jpg/);
  assert.doesNotMatch(html, /Depop Only/i);
});

test("unknown handle gives a 404 page", async () => {
  resetCatalogCache();
  mockShopify(catalogHandler);
  const response = await productPageGet({ env: ENV, params: { slug: "not-a-product" }, request: new Request("https://jerseysfrmjb.com/products/not-a-product") });
  assert.equal(response.status, 404);
});

test("sitemap and product feed list Shopify products without the database", async () => {
  resetCatalogCache();
  mockShopify(catalogHandler);
  const sitemap = await sitemapGet({ env: ENV, request: new Request("https://jerseysfrmjb.com/sitemap.xml") });
  assert.equal(sitemap.status, 200);
  assert.match(await sitemap.text(), /products\/club-arsenal-saka-home/);
  const feed = await catalogResponse({ env: ENV, request: new Request("https://jerseysfrmjb.com/api/catalog/products.json") }, "json");
  assert.equal(feed.status, 200);
  const body = await feed.json();
  assert.equal(body.product_count, 1);
});
test("admin tools read Shopify jerseys in catalog mode and D1 otherwise", async () => {
  const { adminCatalogRows, adminCatalogRowById, trustedImageUrl } = await import("../functions/api/admin/_catalogRows.js");
  assert.equal(await adminCatalogRows({ DB: {} }), null);
  assert.equal(await adminCatalogRowById({ DB: {} }, "x"), undefined);

  resetCatalogCache();
  mockShopify(catalogHandler);
  const rows = await adminCatalogRows(ENV);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, PRODUCT.handle);
  assert.equal(rows[0].price, 55);
  assert.equal(rows[0].quantity, 2);
  assert.deepEqual(JSON.parse(rows[0].sizes_json), { M: 2 });
  assert.equal(JSON.parse(rows[0].photos)[0].src, "https://cdn.shopify.com/s/files/front-abc.jpg");
  assert.equal((await adminCatalogRowById(ENV, PRODUCT.handle)).name, PRODUCT.title);
  assert.equal(await adminCatalogRowById(ENV, "nope"), null);

  assert.equal(trustedImageUrl("https://jerseysfrmjb.com", "/images/a.jpg"), "https://jerseysfrmjb.com/images/a.jpg");
  assert.equal(trustedImageUrl("https://jerseysfrmjb.com", "https://cdn.shopify.com/s/files/a.jpg"), "https://cdn.shopify.com/s/files/a.jpg");
  assert.equal(trustedImageUrl("https://jerseysfrmjb.com", "https://evil.example/a.jpg"), "");
  assert.equal(trustedImageUrl("https://jerseysfrmjb.com", "http://cdn.shopify.com/a.jpg"), "");
});

function fakeDb() {
  const statement = { bind() { return statement; }, run: async () => ({}), first: async () => null, all: async () => ({ results: [] }) };
  return { prepare: () => statement };
}

test("Pinterest queue uses Shopify stock and photos, never sold-out jerseys", async () => {
  const { createQueueRecord } = await import("../functions/api/admin/pinterest/_queue.js");
  const soldOut = { ...PRODUCT_WITH_PHOTOS, handle: "sold-out", variants: { nodes: [PRODUCT.variants.nodes[2]] } };
  resetCatalogCache();
  mockShopify({ JerseysFrmJBCatalog: () => ({ products: { pageInfo: { hasNextPage: false }, nodes: [PRODUCT_WITH_PHOTOS, soldOut] } }) });
  const env = { ...ENV, DB: fakeDb() };
  const base = { board_id: "b1", title: "Saka", description: "Arsenal home jersey" };
  await assert.rejects(createQueueRecord(env, { ...base, product_id: "sold-out" }), /Sold-out/);
  await assert.rejects(createQueueRecord(env, { ...base, product_id: "nope" }), /not found/);
  // An in-stock Shopify jersey with a cdn.shopify.com photo gets past every product check.
  const failure = await createQueueRecord(env, { ...base, product_id: PRODUCT.handle }).then(() => null, error => error);
  if (failure) assert.doesNotMatch(String(failure.message), /publishable|not found|Sold-out/);
});