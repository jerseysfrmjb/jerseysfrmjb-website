import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = file => readFile(path.join(workspace, file), "utf8");

const [
  homepage,
  shopAll,
  club,
  retro,
  world,
  storefront,
  cartClient,
  productPage,
  styles,
  analytics
] = await Promise.all([
  read("index.html"),
  read("shop-all.html"),
  read("club-jerseys.html"),
  read("retro-jerseys.html"),
  read("worldcup-jerseys.html"),
  read("storefront.js"),
  read("shopify-cart.js"),
  read("functions/products/_page.js"),
  read("styles.css"),
  read("analytics.js")
]);

assert.match(homepage, /href="\/shop-all\?stock=available#inventory">Shop Available Jerseys/);
// Shopify checkout is live: static HTML (what search engines read first) uses
// checkout wording. storefront.js still switches pages to "Depop only" at
// runtime if checkout is ever turned off, and shopify-cart.js switches back.
assert.doesNotMatch(homepage, /Temporary purchase update/);
assert.doesNotMatch(homepage, /Depop only|eBay are unavailable/i);
assert.match(homepage, /class="where-to-buy website-checkout-promo"/);
assert.match(homepage, /Shop on Depop/, "Depop stays available as a second option");

for (const page of [shopAll, club, retro, world]) {
  assert.match(page, /class="inventory-page" id="inventory"/);
  assert.match(page, /class="where-to-buy website-checkout-promo"/);
  assert.match(page, /check out securely on Shopify/);
  assert.doesNotMatch(page, /Depop only|eBay are unavailable|site-status-banner/i);
}
assert.match(storefront, /section\.innerHTML = '<span class="section-kicker">Depop Only For Now<\/span>/, "fallback for when checkout is off");
assert.match(storefront, /hasAttribute\("data-checkout-live"\)/);

assert.match(storefront, /new URLSearchParams\(window\.location\.search\)\.get\("stock"\)/);
assert.match(storefront, /item\.featured && isAvailable\(item\)/);
assert.doesNotMatch(storefront, /Choose Size &amp; Buy/);
assert.match(cartClient, /function shopifyCart/);
assert.match(productPage, /const PUBLIC_DEPOP_ONLY = true/);
assert.match(productPage, /shopifyCheckoutEnabled && !PUBLIC_DEPOP_ONLY/);
assert.match(styles, /\.product-mobile-shopify-bar nav/);
assert.match(styles, /\.website-checkout-promo>p/);

assert.match(analytics, /utm_source/);
assert.match(analytics, /utm_medium/);
assert.match(analytics, /utm_campaign/);
assert.match(analytics, /utm_content/);
assert.match(analytics, /pinterest/);
assert.match(analytics, /instagram/);
assert.match(analytics, /tiktok/);

console.log("Website checkout promotion tests passed.");
