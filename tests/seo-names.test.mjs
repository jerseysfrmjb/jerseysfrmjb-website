import assert from "node:assert/strict";

import { seoPlayerName, seoTeamName } from "../functions/api/catalog/_products.js";
import { buildSeoProducts, canonicalEntitySlug, collectionTitle, entityCollections, renderSeoCollectionPage } from "../functions/_seo.js";

// One page per player: shirt numbers and kids-kit prefixes are dropped, junk names are skipped.
assert.equal(seoPlayerName("Cristiano Ronaldo 7"), "Cristiano Ronaldo");
assert.equal(seoPlayerName("Children Jude Bellingham 5"), "Jude Bellingham");
assert.equal(seoPlayerName("Lamine Yamal 19"), "Lamine Yamal");
assert.equal(seoPlayerName("David Beckham —"), "David Beckham");
assert.equal(seoPlayerName("Children FC"), "");
assert.equal(seoPlayerName("Children"), "");
assert.equal(seoPlayerName("FC"), "");

// One page per team: retro, fifth-kit and kids versions share the team page.
assert.equal(seoTeamName("Manchester United Retro / "), "Manchester United");
assert.equal(seoTeamName("PSG Fifth / "), "PSG");
assert.equal(seoTeamName("Juventus Pink / Retro"), "Juventus");
assert.equal(seoTeamName("Real Madrid / Size 28"), "Real Madrid");
assert.equal(seoTeamName("Club América / "), "Club América");

// Old addresses redirect to the merged page.
assert.equal(canonicalEntitySlug("players", "cristiano-ronaldo-7"), "cristiano-ronaldo");
assert.equal(canonicalEntitySlug("players", "children-jude-bellingham-5"), "jude-bellingham");
assert.equal(canonicalEntitySlug("teams", "psg-retro"), "psg");
assert.equal(canonicalEntitySlug("teams", "juventus-pink-retro"), "juventus");
assert.equal(canonicalEntitySlug("teams", "real-madrid-size-28"), "real-madrid");
assert.equal(canonicalEntitySlug("players", "erling-haaland"), "erling-haaland");

const photo = name => JSON.stringify([{ src: `https://cdn.shopify.com/${name}-front.jpg`, alt: "front" }, { src: `https://cdn.shopify.com/${name}-back.jpg`, alt: "back" }]);
const rows = [
  { id: "cr7-home", category: "retro", name: "Cristiano Ronaldo 7 | Manchester United 2007/08 Home Retro Short Sleeve Jersey/Kit (Medium)", sizes_json: '{"M":2}', quantity: 2, website_price: 50, base_price: 50, compare_at_price: 55, photos: photo("a") },
  { id: "cr7-away", category: "retro", name: "Cristiano Ronaldo 7| Manchester United 2007/08 Away Retro Long Sleeve Jersey/Kit", sizes_json: '{"M":5}', quantity: 5, website_price: 50, base_price: 50, compare_at_price: 55, photos: photo("b") },
  { id: "kids-bellingham", category: "kids", name: "Children Jude Bellingham 5 | Real Madrid Home Jersey/Kit Fan Version (Top+Shorts+Socks) Size 28", sizes_json: '{"28":1}', quantity: 1, website_price: 50, base_price: 50, photos: photo("c") },
  { id: "bellingham-eng", category: "world", name: "Jude Bellingham 10 | England 2026 World Cup Home Jersey/Kit Fan Version (Medium)", sizes_json: '{"M":1}', quantity: 1, website_price: 50, base_price: 50, photos: photo("d") }
];
const products = buildSeoProducts(rows, { siteOrigin: "https://jerseysfrmjb.com" });
const entities = entityCollections(products);
assert.deepEqual(entities.players.map(player => player.slug), ["cristiano-ronaldo", "jude-bellingham"]);

const ronaldo = products.filter(product => product.identity.player === "Cristiano Ronaldo");
assert.equal(collectionTitle(ronaldo, "Cristiano Ronaldo"), "Cristiano Ronaldo Retro Jerseys | From $50 | JerseysFrmJB");
const html = renderSeoCollectionPage(ronaldo, "players", { siteOrigin: "https://jerseysfrmjb.com", checkoutLive: true });
assert.match(html, /<title>Cristiano Ronaldo Retro Jerseys \| From \$50 \| JerseysFrmJB<\/title>/);
assert.match(html, /<s>\$55<\/s> <strong>\$50<\/strong>/);
assert.match(html, /Only 2 left/, "low stock (2) is shown");
assert.doesNotMatch(html, /Only 5 left/, "stock above 2 is not shown");
assert.match(html, /flat \$4/);
assert.doesNotMatch(html, /Depop purchase option/);

console.log("SEO page names, redirects, titles, prices and low-stock notes validated");
