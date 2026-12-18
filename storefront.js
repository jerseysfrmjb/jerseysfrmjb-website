const STOREFRONT_STYLE_VERSION = "holiday-5";

document.querySelectorAll('link[rel="stylesheet"][href*="styles.css"]').forEach(stylesheet => {
  const url = new URL(stylesheet.href, window.location.href);
  if (url.searchParams.get("v") === STOREFRONT_STYLE_VERSION) return;
  url.searchParams.set("v", STOREFRONT_STYLE_VERSION);
  stylesheet.href = url.toString();
});

const toggle = document.querySelector(".menu-toggle");
const drawer = document.querySelector(".drawer");
const backdrop = document.querySelector(".drawer-backdrop");
const closeButton = document.querySelector(".drawer-close");
const STOREFRONT_PRODUCTS = new Map();
const FAVORITES_KEY = "jerseysfrmjb_favorites_v1";

function enhanceMobileDrawer() {
  if (!drawer || drawer.dataset.enhanced === "true") return;

  drawer.dataset.enhanced = "true";
  drawer.insertAdjacentHTML("afterbegin", `
    <div class="drawer-brand">
      <img src="/assets/jerseysfrmjb-logo.jpg" alt="JerseysFrmJB logo" width="44" height="44" loading="lazy" decoding="async">
      <div>
        <strong>JerseysFrmJB</strong>
        <span>Football Jerseys</span>
      </div>
    </div>
  `);

  const iconMap = {
    Home: "\u2302",
    "Shop All": "\u25C6",
    "World Cup Jerseys": "\u25CE",
    "Retro Jerseys": "\u21BA",
    "Club Jerseys": "\u25A6",
    "Kids Kits": "\u25C7",
    "Size Guide": "\u25A3",
    Contact: "\u2709"
  };

  drawer.querySelectorAll("a").forEach(link => {
    const label = link.textContent.trim();
    const icon = iconMap[label] || "\u2022";
    link.classList.add("drawer-link");
    link.innerHTML = `<span class="drawer-link-icon" aria-hidden="true">${icon}</span><span>${escapeHtml(label)}</span>`;
  });
}

function setDrawer(open) {
  if (!drawer || !backdrop || !toggle) return;
  enhanceMobileDrawer();
  drawer.classList.toggle("open", open);
  backdrop.classList.toggle("open", open);
  drawer.setAttribute("aria-hidden", String(!open));
  toggle.setAttribute("aria-expanded", String(open));
  document.body.classList.toggle("mobile-drawer-open", open);
  if (open) closeButton?.focus();
  else if (document.activeElement && drawer.contains(document.activeElement)) toggle.focus();
}

if (toggle && closeButton && backdrop) {
  enhanceMobileDrawer();
  toggle.addEventListener("click", () => setDrawer(true));
  closeButton.addEventListener("click", () => setDrawer(false));
  backdrop.addEventListener("click", () => setDrawer(false));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && drawer.classList.contains("open")) setDrawer(false);
  });
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

const INVENTORY_IMAGE_REVISIONS = new Map([
  ["assets/inventory/retro-ac-milan-kaka-home-0607-long-front.jpg", "d29952f"],
  ["assets/inventory/retro-ac-milan-kaka-home-0607-long-back.jpg", "d29952f"],
  ["assets/inventory/club-real-front.jpg", "20260726-2"],
  ["assets/inventory/club-real-back.jpg", "20260726-2"],
  ["assets/inventory/club-city-front.jpg", "20260726-2"],
  ["assets/inventory/club-city-back.jpg", "20260726-2"],
  ["assets/inventory/club-dortmund-front.jpg", "20260814"],
  ["assets/inventory/club-dortmund-back.jpg", "20260814"],
  ["assets/inventory/club-dortmund-front-v2.jpg", "20260814"],
  ["assets/inventory/club-dortmund-back-v2.jpg", "20260814"],
  ["assets/inventory/retro-ronaldo-short-front.jpg", "20260814"],
  ["assets/inventory/retro-ronaldo-short-back.jpg", "20260814"],
  ["assets/inventory/retro-ronaldo-short-front-v2.jpg", "20260814"],
  ["assets/inventory/retro-ronaldo-short-back-v2.jpg", "20260814"]
]);

function inventoryImageSrc(src = "") {
  const value = String(src);
  const normalized = value.split(/[?#]/, 1)[0].replace(/^\//, "");
  const revision = INVENTORY_IMAGE_REVISIONS.get(normalized);
  if (!revision) return value;
  return `${value}${value.includes("?") ? "&" : "?"}v=${revision}`;
}

function responsiveInventoryImage(src = "", alt = "", options = {}) {
  const original = inventoryImageSrc(src);
  const normalized = String(src).split(/[?#]/, 1)[0].replace(/^\//, "");
  const match = normalized.match(/^assets\/inventory\/(.+)\.(?:jpe?g|png)$/i);
  const loading = options.loading || "lazy";
  const extra = options.fetchpriority ? ` fetchpriority="${escapeHtml(options.fetchpriority)}"` : "";
  if (!match && /^https:\/\/cdn\.shopify\.com\//i.test(original)) {
    // Shopify's image CDN resizes on request, so phones download smaller files.
    const sized = width => `${original}${original.includes("?") ? "&" : "?"}width=${width}`;
    return `<img src="${escapeHtml(sized(900))}" srcset="${escapeHtml(sized(480))} 480w, ${escapeHtml(sized(900))} 900w, ${escapeHtml(sized(1280))} 1280w" sizes="${escapeHtml(options.sizes || "(max-width: 540px) 50vw, (max-width: 900px) 50vw, 440px")}" alt="${escapeHtml(alt)}" title="${escapeHtml(alt)}" width="1280" height="1280" loading="${escapeHtml(loading)}" decoding="async"${extra}>`;
  }
  if (!match) return `<img src="${escapeHtml(original)}" alt="${escapeHtml(alt)}" title="${escapeHtml(alt)}" width="1280" height="1280" loading="${escapeHtml(loading)}" decoding="async"${extra}>`;
  const base = `/assets/inventory/responsive/${match[1]}`;
  const revision = INVENTORY_IMAGE_REVISIONS.get(normalized);
  const responsiveImage = width => `${base}-${width}.webp${revision ? `?v=${revision}` : ""}`;
  return `<picture>
    <source type="image/webp" srcset="${escapeHtml(responsiveImage(480))} 480w, ${escapeHtml(responsiveImage(900))} 900w" sizes="${escapeHtml(options.sizes || "(max-width: 540px) 50vw, (max-width: 900px) 50vw, 440px")}">
    <img src="${escapeHtml(original)}" alt="${escapeHtml(alt)}" title="${escapeHtml(alt)}" width="1280" height="1280" loading="${escapeHtml(loading)}" decoding="async"${extra}>
  </picture>`;
}

function requestedCatalogProductId() {
  const queryId = new URLSearchParams(window.location.search).get("product")?.trim();
  if (queryId) return queryId;
  try {
    const hash = decodeURIComponent(window.location.hash.slice(1));
    return hash.startsWith("product-") ? hash.slice("product-".length) : "";
  } catch {
    return "";
  }
}

function focusRequestedCatalogProduct(grid) {
  const requestedId = requestedCatalogProductId();
  if (!requestedId) return;
  const card = [...grid.querySelectorAll("article[data-id]")]
    .find(item => item.dataset.id === requestedId);
  if (!card) return;

  card.hidden = false;
  card.classList.add("catalog-product-target");
  card.setAttribute("tabindex", "-1");
  window.requestAnimationFrame(() => {
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.focus({ preventScroll: true });
    window.JerseysMetaPixel?.trackProductView(card);
  });
}

function totalQuantity(item) {
  const sizes = item?.sizes || {};
  const sizeTotal = Object.values(sizes).reduce((sum, qty) => sum + Math.max(0, Math.floor(Number(qty || 0))), 0);
  return sizeTotal || Math.max(0, Math.floor(Number(item?.quantity || 0))) || (item?.available ? 1 : 0);
}

function isAvailable(item) {
  return totalQuantity(item) > 0;
}

function isNewArrival(item) {
  if (!item?.new_arrival) return false;
  if (!item.date_added) return true;
  const date = new Date(String(item.date_added).includes("T") ? item.date_added : item.date_added + "T00:00:00");
  if (Number.isNaN(date.getTime())) return true;
  return (Date.now() - date.getTime()) / 86400000 <= 7;
}

const CLUB_TOP_ORDER = new Map([
  ["club-barcelona-raphinha-home-2526", -400],
  ["club-barcelona-yamal-home-2526", -390],
  ["club-real-madrid-mbappe-home-2526", -380],
  ["club-real-madrid-bellingham-home-2526", -370]
]);

function clubFeaturedSortOrder(item) {
  if (item?.category !== "club") return null;
  const name = String(item.name || "").toLowerCase();
  if (name.includes("raphinha") && name.includes("barcelona")) return -400;
  if (name.includes("lamine yamal") && name.includes("barcelona")) return -390;
  if (name.includes("mbappe") && name.includes("real madrid")) return -380;
  if (name.includes("bellingham") && name.includes("real madrid")) return -370;
  return null;
}

function effectiveSortOrder(item) {
  if (item?.category === "club" && CLUB_TOP_ORDER.has(item.id)) {
    return CLUB_TOP_ORDER.get(item.id);
  }
  const clubOrder = clubFeaturedSortOrder(item);
  if (clubOrder !== null) return clubOrder;
  return Number(item?.sort_order || 0);
}

function sortInventory(items) {
  return [...items].sort((a, b) => Number(isAvailable(b)) - Number(isAvailable(a)) || effectiveSortOrder(a) - effectiveSortOrder(b) || a.name.localeCompare(b.name));
}

function activeSizes(item) {
  const sizes = item?.sizes || {};
  const order = ["24", "26", "28", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
  return order.filter(size => Number(sizes[size]) > 0);
}

function sizeLabel(value = "") {
  const normalized = String(value).trim().toLowerCase();
  if (normalized === "24" || normalized === "kids 24") return "Kids 24";
  if (normalized === "26" || normalized === "kids 26") return "Kids 26";
  if (normalized === "28" || normalized === "kids 28") return "Kids 28";
  if (normalized === "s" || normalized === "small") return "Small";
  if (normalized === "m" || normalized === "medium") return "Medium";
  if (normalized === "l" || normalized === "large") return "Large";
  if (/^(xl|2xl|3xl|4xl|x-large|extra large)/i.test(normalized)) return "XL+";
  return "";
}

function sizeLabelsFromText(value = "") {
  const text = String(value).toLowerCase();
  const labels = [];
  if (/\b24\b/.test(text)) labels.push("Kids 24");
  if (/\b26\b/.test(text)) labels.push("Kids 26");
  if (/\b28\b/.test(text)) labels.push("Kids 28");
  if (/\b(s|small)\b/.test(text)) labels.push("Small");
  if (/\b(m|medium)\b/.test(text)) labels.push("Medium");
  if (/\b(l|large)\b/.test(text)) labels.push("Large");
  if (/\b(xl|2xl|3xl|4xl|x-large|extra large)\b/.test(text)) labels.push("XL+");
  return [...new Set(labels)];
}

function displaySize(item) {
  const active = activeSizes(item);
  const labels = active.length
    ? active.map(size => sizeLabel(size) || size)
    : sizeLabelsFromText(item?.size || "");
  return labels.length ? [...new Set(labels)].join(", ") : String(item?.size || "");
}

function searchText(item) {
  return [item.id, item.name, item.category, categoryLabel(item.category), item.size, displaySize(item), ...(item.photos || []).map(photo => photo.alt || "")].join(" ").toLowerCase();
}

function productFilterIdentity(item = {}) {
  const title = String(item.name || "").replace(/\s+/g, " ").trim();
  const seasonMatch = title.match(/\b(?:19|20)?\d{2}\s*[\/-]\s*(?:\d{2}|(?:19|20)\d{2})\b/);
  const season = seasonMatch ? seasonMatch[0].replace(/\s+/g, "") : "";
  const beforePipe = title.split("|")[0].trim();
  const player = /#\d+/.test(beforePipe) ? beforePipe.replace(/#\d+.*/, "").trim() : "";
  let team = title.includes("|") ? title.split("|")[1].trim() : title;
  team = team.replace(seasonMatch?.[0] || "", "").replace(/\b(?:home|away|third|3rd|goalkeeper|training|kit|jersey|shirt|longsleeve|long sleeve|short sleeve|fan version|player version).*$/i, "").trim();
  if (!team && item.category === "retro") team = title.replace(seasonMatch?.[0] || "", "").replace(/\b(?:home|away|third|3rd|kit|jersey|shirt).*$/i, "").trim();
  const lowered = title.toLowerCase();
  const league = [
    [["barcelona", "real madrid", "atletico madrid"], "La Liga"],
    [["manchester united", "manchester city", "liverpool", "arsenal", "chelsea", "tottenham"], "Premier League"],
    [["ac milan", "inter milan", "juventus", "napoli", "roma"], "Serie A"],
    [["bayern", "dortmund", "leverkusen"], "Bundesliga"],
    [["paris saint", "psg", "marseille", "monaco"], "Ligue 1"]
  ].find(([clubs]) => clubs.some(club => `${team} ${title}`.toLowerCase().includes(club)))?.[1];
  const competition = item.category === "world" || lowered.includes("world cup")
    ? "World Cup"
    : lowered.includes("champions league") || lowered.includes("ucl")
      ? "Champions League"
      : item.category === "retro" ? "Retro" : (league || "Club");
  const prices = item.shopify_product_id
    ? { Depop: websiteCheckoutPrice(item), eBay: null }
    : synchronizedMarketplacePrices(item);
  const price = [prices.Depop, prices.eBay]
    .filter(value => value !== null && value !== undefined && Number.isFinite(Number(value)))
    .map(Number).sort((a, b) => a - b)[0] ?? null;
  return { player, team, competition, season, price };
}

const SEARCH_ALIASES = new Map([
  ["barca", "barcelona"],
  ["fcb", "barcelona"],
  ["real", "real madrid"],
  ["rma", "real madrid"],
  ["mufc", "manchester united"],
  ["man u", "manchester united"],
  ["man utd", "manchester united"],
  ["mcfc", "manchester city"],
  ["man city", "manchester city"],
  ["acm", "ac milan"],
  ["bvb", "borussia dortmund"],
  ["usmnt", "usa united states"],
  ["cr7", "cristiano ronaldo"],
  ["leo", "lionel messi"],
  ["la pulga", "lionel messi"],
  ["ney", "neymar"],
  ["bellingol", "jude bellingham"]
]);

function normalizeSearchValue(value = "") {
  return String(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function expandedSearchQuery(value = "") {
  const normalized = normalizeSearchValue(value);
  return SEARCH_ALIASES.get(normalized) || normalized;
}

function editDistance(a = "", b = "") {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let indexA = 1; indexA <= a.length; indexA += 1) {
    const current = [indexA];
    for (let indexB = 1; indexB <= b.length; indexB += 1) {
      current[indexB] = Math.min(
        current[indexB - 1] + 1,
        previous[indexB] + 1,
        previous[indexB - 1] + (a[indexA - 1] === b[indexB - 1] ? 0 : 1)
      );
    }
    previous.splice(0, previous.length, ...current);
  }
  return previous[b.length];
}

function fuzzyTokenMatch(queryToken, searchTokens) {
  if (queryToken.length < 4) return searchTokens.includes(queryToken);
  const allowance = queryToken.length >= 8 ? 2 : 1;
  return searchTokens.some(token =>
    Math.abs(token.length - queryToken.length) <= allowance &&
    editDistance(queryToken, token) <= allowance
  );
}

function searchScore(card, query = "") {
  const expanded = expandedSearchQuery(query);
  if (!expanded) return 1;
  const title = normalizeSearchValue(card.querySelector(".product-title-link")?.dataset.originalTitle || card.querySelector(".product-title-link")?.textContent || "");
  const haystack = normalizeSearchValue(card.dataset.search || "");
  if (title === expanded) return 1000;
  if (title.startsWith(expanded)) return 850;
  if (title.includes(expanded)) return 750;
  if (haystack.includes(expanded)) return 650;
  const queryTokens = expanded.split(" ").filter(Boolean);
  const searchTokens = haystack.split(" ").filter(Boolean);
  if (queryTokens.every(token => searchTokens.includes(token))) return 500;
  if (queryTokens.every(token => fuzzyTokenMatch(token, searchTokens))) return 300;
  return 0;
}

function highlightCardTitle(card, query = "") {
  const link = card.querySelector(".product-title-link");
  if (!link) return;
  if (!link.dataset.originalTitle) link.dataset.originalTitle = link.textContent || "";
  const title = link.dataset.originalTitle;
  const normalizedQuery = expandedSearchQuery(query);
  if (!normalizedQuery) {
    link.textContent = title;
    return;
  }
  const directPattern = normalizedQuery
    .split(" ")
    .filter(Boolean)
    .map(token => token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  if (!directPattern) {
    link.textContent = title;
    return;
  }
  const pattern = new RegExp(`(${directPattern})`, "ig");
  const parts = title.split(pattern);
  link.replaceChildren(...parts.filter(Boolean).map(part => {
    if (!pattern.test(part)) return document.createTextNode(part);
    pattern.lastIndex = 0;
    const mark = document.createElement("mark");
    mark.textContent = part;
    return mark;
  }));
}

function categoryLabel(category = "") {
  return { world: "World Cup", club: "Club", retro: "Retro", kids: "Kids Kits" }[category] || category;
}

const PUBLIC_MARKETPLACES = [
  { name: "Depop", linkKey: "depop", icon: "\u{1F6CD}", defaultUrl: "https://www.depop.com/jerseysfrmjb/" },
  { name: "Facebook", linkKey: "facebook", icon: "\u{1F465}" },
  { name: "Local", linkKey: "local", icon: "\u{1F4CD}" },
  { name: "Other", linkKey: "other", icon: "\u{1F517}" }
];
const DEFAULT_PURCHASE_URL = "https://www.depop.com/jerseysfrmjb/";

function formatPriceValue(value) {
  const raw = String(value).trim();
  if (!raw) return "";
  const number = Number(raw);
  return Number.isFinite(number) ? number.toFixed(2).replace(/\.00$/, "") : String(value);
}

function numericPublicPrice(value) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function synchronizedMarketplacePrices(item = {}) {
  // Shopify-catalog items: Depop prices live on Depop, so never guess them from the website (sale) price.
  if (item.shopify_product_id) return { Depop: null, eBay: null };
  const savedPrices = item.platform_prices || {};
  const savedDepop = numericPublicPrice(savedPrices.Depop);
  const savedEbay = numericPublicPrice(savedPrices.eBay);
  const fallback = numericPublicPrice(item.base_price ?? item.price);
  const depop = savedDepop ?? (savedEbay === null ? fallback : Math.max(0, savedEbay - 5));
  return {
    Depop: depop,
    eBay: savedEbay ?? (depop === null ? null : depop + 5)
  };
}

function renderPlatformAvailability(item = {}, available = true) {
  const synchronizedPrices = synchronizedMarketplacePrices(item);
  if (!available) {
    // eBay selling is paused, so restock requests only show the Depop price.
    const expectedPrices = ["Depop"].flatMap(platform => {
      const price = synchronizedPrices[platform];
      return price === null || price === undefined
        ? []
        : [`<span><b>${escapeHtml(platform)}</b> $${escapeHtml(formatPriceValue(price))}</span>`];
    }).join("");
    return `
      <section class="product-request-card" aria-label="Request this sold-out jersey">
        <div class="product-request-icon" aria-hidden="true">&#8635;</div>
        <div class="product-request-copy">
          <span class="product-request-eyebrow">Restock requests open</span>
          <strong>Want this jersey?</strong>
          <p>Tell us the size you need and we will use your request to plan the next restock.</p>
        </div>
        ${expectedPrices ? `<div class="product-request-prices"><small>Expected marketplace price</small><div>${expectedPrices}</div></div>` : ""}
        <button type="button" data-open-help data-help-request-type="restock_request"><span>Request This Jersey</span><span aria-hidden="true">&rarr;</span></button>
      </section>`;
  }

  const savedPrices = item.platform_prices || {};
  const links = item.links || {};
  const offers = PUBLIC_MARKETPLACES.flatMap(platform => {
    const value = synchronizedPrices[platform.name] ?? savedPrices[platform.name];
    if (value === null || value === undefined || String(value).trim() === "") {
      return item.shopify_product_id && platform.name === "Depop" ? [{ ...platform, price: "" }] : [];
    }
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount < 0) return [];
    return [{ ...platform, price: formatPriceValue(amount) }];
  });

  if (!offers.length) {
    return `
      <section class="platform-availability platform-availability-empty" aria-label="Purchase options">
        <h4>Purchase Options</h4>
        <p>Marketplace listing coming soon.</p>
        <button type="button" data-open-help data-help-request-type="jersey_request">Ask About This Jersey</button>
      </section>`;
  }

  return `
    <section class="platform-availability" aria-label="Available marketplaces">
      <h4>Available On</h4>
      <div class="platform-offers">
        ${offers.map(offer => {
          const action = available
            ? `<a class="platform-buy-button" href="${escapeHtml(links[offer.linkKey] || offer.defaultUrl || links.depop || DEFAULT_PURCHASE_URL)}" target="_blank" rel="noopener" data-analytics-product-id="${escapeHtml(item.id || "")}" data-analytics-product-name="${escapeHtml(item.name || "")}" data-analytics-marketplace="${escapeHtml(offer.name)}">Buy on ${escapeHtml(offer.name)}</a>`
            : `<span class="platform-buy-button disabled" aria-disabled="true">Sold Out</span>`;
          return `
            <div class="platform-offer">
              <div class="platform-offer-label"><div class="platform-name"><span aria-hidden="true">${escapeHtml(offer.icon)}</span>${escapeHtml(offer.name)}</div>${offer.price ? `<b>&mdash; $${escapeHtml(offer.price)}</b>` : ""}</div>
              ${action}
            </div>`;
        }).join("")}
      </div>
    </section>`;
}

function metaProductPrice(item = {}) {
  const facebookPrice = item.platform_prices?.Facebook;
  const value = facebookPrice === null || facebookPrice === undefined || String(facebookPrice).trim() === ""
    ? item.price
    : facebookPrice;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount.toFixed(2) : "";
}

function metaProductAttributes(item = {}, available = true) {
  return [
    'data-meta-product="true"',
    `data-product-id="${escapeHtml(item.id || "")}"`,
    `data-product-name="${escapeHtml(item.name || "")}"`,
    `data-product-value="${escapeHtml(metaProductPrice(item))}"`,
    `data-product-category="${escapeHtml(categoryLabel(item.category))}"`,
    `data-product-availability="${available ? "in stock" : "out of stock"}"`
  ].join(" ");
}

function productDetailsUrl(id = "") {
  return `/products/${encodeURIComponent(String(id).trim())}`;
}

function websiteCheckoutPrice(item = {}) {
  return numericPublicPrice(item.website_price) ?? numericPublicPrice(item.base_price ?? item.price);
}

// Shopify-catalog cards buy straight from the card: price (with sale), size, Add to Cart.
// shopify-cart.js handles any [data-shopify-product] block with a [data-shopify-size] field.
function sellsOnWebsite(item = {}, available = true) {
  return Boolean(available && item.shopify_product_id && activeSizes(item).length && websiteCheckoutPrice(item));
}

function cardPriceMarkup(item = {}) {
  const price = websiteCheckoutPrice(item);
  const was = numericPublicPrice(item.compare_at_price);
  const now = `<strong>$${escapeHtml(formatPriceValue(price))}</strong>`;
  if (was === null || was <= price) return `<p class="card-price">${now}</p>`;
  return `<p class="card-price"><s>$${escapeHtml(formatPriceValue(was))}</s> ${now} <em>Save $${escapeHtml(formatPriceValue(was - price))}</em></p>`;
}

function renderWebsiteCheckout(item = {}, available = true) {
  if (!sellsOnWebsite(item, available)) return "";
  const sizes = activeSizes(item);
  const sizeField = sizes.length === 1
    ? `<input type="hidden" data-shopify-size value="${escapeHtml(sizes[0])}">`
    : `<label class="card-size-select"><span>Size</span><select data-shopify-size><option value="">Choose a size</option>${sizes.map(size => `<option value="${escapeHtml(size)}">${escapeHtml(sizeLabel(size) || size)}</option>`).join("")}</select></label>`;
  const depop = (item.links && item.links.depop) || DEFAULT_PURCHASE_URL;
  // Real Shopify stock; only shown when 1 or 2 are left.
  const left = Object.values(item.stock || {}).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
  const stockNote = left > 0 && left <= 2 ? `<p class="stock-note">Only ${left} left</p>` : "";
  return `
    <div class="card-checkout" data-shopify-product data-product-id="${escapeHtml(item.id || "")}" data-product-name="${escapeHtml(item.name || "")}" data-product-price="${escapeHtml(Number(websiteCheckoutPrice(item)).toFixed(2))}">
      ${cardPriceMarkup(item)}${stockNote}
      ${sizeField}
      <button class="card-add-button" type="button" data-shopify-add>Add to Cart</button>
      <p class="card-checkout-status" data-shopify-status aria-live="polite"></p>
      <a class="card-depop-link" href="${escapeHtml(depop)}" target="_blank" rel="noopener" data-analytics-product-id="${escapeHtml(item.id || "")}" data-analytics-product-name="${escapeHtml(item.name || "")}" data-analytics-marketplace="Depop">Also available on Depop <span aria-hidden="true">&nearr;</span></a>
    </div>`;
}

function applyTemporaryPurchaseMode() {
  // Server-rendered pages mark themselves when Shopify checkout is live.
  if (document.body?.hasAttribute("data-checkout-live")) return;
  if (!document.querySelector(".site-status-banner")) {
    const header = document.querySelector(".site-header");
    if (header) {
      const banner = document.createElement("aside");
      banner.className = "site-status-banner";
      banner.setAttribute("role", "status");
      banner.setAttribute("aria-label", "Temporary purchase update");
      banner.innerHTML = '<strong>Temporary purchase update</strong><span>Shopify checkout and eBay are unavailable right now. Please purchase through Depop only.</span><a href="https://www.depop.com/jerseysfrmjb/" target="_blank" rel="noopener">Shop on Depop <span aria-hidden="true">&nearr;</span></a>';
      header.insertAdjacentElement("afterend", banner);
    }
  }

  document.querySelectorAll(".website-checkout-promo").forEach(section => {
    section.classList.remove("website-checkout-promo");
    section.classList.add("marketplace-only-promo");
    section.setAttribute("aria-label", "Depop purchase option");
    section.innerHTML = '<span class="section-kicker">Depop Only For Now</span><h2>Ready to order?</h2><p>Shopify checkout is temporarily unavailable and eBay is currently down. Available jerseys can be purchased through Depop only.</p><div class="marketplace-buttons"><a class="shop-button recommended" href="https://www.depop.com/jerseysfrmjb/" target="_blank" rel="noopener">Shop on Depop <span aria-hidden="true">&nearr;</span></a></div>';
  });

  document.querySelectorAll(".page-intro").forEach(intro => {
    if (/add it to your cart/i.test(intro.textContent)) {
      // shopify-cart.js reverses this exact swap when checkout is live.
      intro.textContent = intro.textContent.replace(/add it to your cart/i, "purchase through Depop only for now");
    } else if (/shopify/i.test(intro.textContent)) {
      intro.textContent = "Browse available jerseys, then purchase through Depop only for now.";
    }
  });

  const buyFlow = document.querySelector(".buy-contact-section");
  if (buyFlow) {
    buyFlow.querySelector(".section-kicker")?.replaceChildren(document.createTextNode("Depop Purchase Only For Now"));
    const intro = buyFlow.querySelector(".buy-flow-heading p");
    if (intro) intro.textContent = "Choose an available jersey, then complete your purchase through Depop.";
    const finalStep = buyFlow.querySelector(".buy-steps article:last-child");
    if (finalStep) {
      finalStep.querySelector("h3")?.replaceChildren(document.createTextNode("Purchase on Depop"));
      finalStep.querySelector("p")?.replaceChildren(document.createTextNode("Shopify checkout and eBay are unavailable right now. Use the Depop listing to purchase."));
    }
  }

}

function applyEbayPaused() {
  // eBay selling is paused: drop store/listing links but keep the feedback
  // profile so past eBay reviews stay visible.
  document.querySelectorAll('a[href*="ebay.com"]:not([href*="/fdbk/"]), a[href*="ebay.us"]').forEach(link => link.remove());
  document.querySelectorAll(".footer-links h3").forEach(heading => {
    if (/marketplaces/i.test(heading.textContent)) heading.textContent = "Purchase";
  });
}

function formatInventoryUpdated(value = "") {
  if (!value) return "";
  const date = new Date(String(value).includes("T") ? value : value + "Z");
  if (Number.isNaN(date.getTime())) return "";
  return "Inventory updated: " + date.toLocaleString([], { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function sizeTokens(value = "") {
  if (Array.isArray(value)) return value;
  return String(value)
    .replace(/&amp;/g, "&")
    .split(/&|,|\+|\/|\u00b7|\band\b/i)
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => part.replace(/Player Version/i, "").trim())
    .filter(Boolean);
}

function filterSizeTokens(item) {
  const active = activeSizes(item);
  if (active.length) {
    return [...new Set(active.map(size => ({ "24": "kids 24", "26": "kids 26", "28": "kids 28", S: "small", M: "medium", L: "large", XL: "xl", "2XL": "2xl", "3XL": "3xl", "4XL": "4xl" }[size] || String(size).toLowerCase())))];
  }
  const labels = sizeLabelsFromText(item?.size || displaySize(item));
  const tokenMap = { Small: "small", Medium: "medium", Large: "large", "XL+": "xl" };
  return [...new Set(labels.filter(Boolean).map(label => tokenMap[label] || label.toLowerCase()))];
}

let homepageInventoryRequest = null;

function fetchHomepageInventory() {
  if (!homepageInventoryRequest) homepageInventoryRequest = fetchInventory({ featured: "true" });
  return homepageInventoryRequest;
}

// Full catalog, shared by New Arrivals, the hero showcase and the featured fallback.
let allInventoryRequest = null;

function fetchAllInventory() {
  if (!allInventoryRequest) allInventoryRequest = fetchInventory();
  return allInventoryRequest;
}

// When no jersey is marked featured (Shopify tag "featured"), show one available
// jersey from each category instead of an empty section.
function fallbackFeaturedItems(items = []) {
  const available = items.filter(isAvailable);
  const picks = [];
  for (const category of ["world", "club", "retro", "kids"]) {
    const match = available.find(item => item.category === category && !picks.includes(item));
    if (match) picks.push(match);
    if (picks.length === 3) return picks;
  }
  return [...picks, ...available.filter(item => !picks.includes(item))].slice(0, 3);
}

function applyHomepageBanner(message = "") {
  const banner = document.querySelector(".restock-banner");
  if (!banner || !message.trim()) return;
  const lines = message.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const title = lines.shift();
  const body = lines.join(" ");
  const titleNode = banner.querySelector("strong");
  const bodyNode = banner.querySelector("p");
  if (titleNode && title) titleNode.textContent = title;
  if (bodyNode && body) bodyNode.textContent = body;
}

function applyHomepageTicker(message = "") {
  if (!message.trim()) return;
  document.querySelectorAll(".ticker-line").forEach(line => {
    line.textContent = message.trim();
  });
}

function applyHomepageStat(message = "") {
  if (!message.trim()) return;
  const statCard = document.querySelector(".brand-stats div:nth-child(4) strong");
  if (statCard) statCard.textContent = message.trim();
}

// Holiday banner on every public page, by the visitor's local date:
//   through Dec 17  Christmas order-by (Thu Dec 17 is the safe cutoff)
//   Dec 18          last call for Christmas
//   Dec 19-26       Merry Christmas
//   Dec 27-Jan 4    New Year
// After Jan 4, 2027 it removes itself.
function holidayBannerMessage(now = new Date()) {
  const day = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  if (day <= 20261217) return { theme: "christmas", icon: "&#127876;", title: "Christmas delivery", chip: "Order by Thu, Dec 17", body: "to make sure your jersey arrives before Christmas.", cta: "Shop now" };
  if (day === 20261218) return { theme: "christmas", icon: "&#127876;", title: "Last call for Christmas", chip: "Order today", body: "Farther addresses may not arrive by the 25th.", cta: "Shop now" };
  if (day <= 20261226) return { theme: "christmas", icon: "&#127876;", title: "Merry Christmas from JB", chip: "Still shipping fast", body: "Treat yourself or grab a late gift.", cta: "Shop now" };
  if (day <= 20270104) return { theme: "new-year", icon: "&#127878;", title: "New year, new kit", chip: "Fresh drops for 2027", body: "Start the year in a new jersey.", cta: "Shop new drops" };
  return null;
}

function wireHolidayBannerClose(banner, closedKey) {
  banner.querySelector(".holiday-banner-close")?.addEventListener("click", () => {
    banner.remove();
    try { sessionStorage.setItem(closedKey, "1"); } catch {}
  });
}

function applyChristmasBanner() {
  // Server-rendered pages (jersey + collection pages) already include it.
  const existing = document.querySelector(".holiday-banner[data-holiday-theme]");
  if (existing) {
    const existingKey = `jfb_holiday_banner_closed_${existing.dataset.holidayTheme}`;
    let closed = false;
    try { closed = sessionStorage.getItem(existingKey) === "1"; } catch {}
    if (closed) existing.remove();
    else wireHolidayBannerClose(existing, existingKey);
    return;
  }
  const message = holidayBannerMessage();
  if (!message || document.querySelector(".holiday-banner") || !document.body) return;
  const closedKey = `jfb_holiday_banner_closed_${message.theme}`;
  try {
    if (sessionStorage.getItem(closedKey) === "1") return;
  } catch {}
  const banner = document.createElement("div");
  banner.className = `holiday-banner holiday-banner-${message.theme}`;
  banner.setAttribute("role", "region");
  banner.setAttribute("aria-label", message.title);
  banner.innerHTML = `<div class="holiday-banner-inner"><span class="holiday-banner-icon" aria-hidden="true">${message.icon}</span><p><strong>${escapeHtml(message.title)}</strong><span class="holiday-banner-chip">${escapeHtml(message.chip)}</span><span class="holiday-banner-body">${escapeHtml(message.body)}</span></p><a class="holiday-banner-cta" href="/shop-all?stock=available#inventory">${escapeHtml(message.cta)} <span aria-hidden="true">&rarr;</span></a><button class="holiday-banner-close" type="button" aria-label="Close banner">&times;</button></div>`;
  wireHolidayBannerClose(banner, closedKey);
  document.body.prepend(banner);
}
applyChristmasBanner();

async function loadSiteSettings() {
  if (!document.querySelector(".restock-banner, .ticker-line, .brand-stats, [data-featured-grid]")) return;
  const data = await fetchHomepageInventory();
  const settings = data.settings || {};
  applyHomepageBanner(settings.homepage_banner_message || "");
  applyHomepageTicker(settings.homepage_ticker_message || "");
  applyHomepageStat(settings.homepage_stat_message || "");
}

loadSiteSettings();

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timeout);
  }
}

async function fetchInventory(params = {}) {
  const query = new URLSearchParams(params);
  const apiUrl = `/api/inventory${query.toString() ? `?${query}` : ""}`;
  try {
    const response = await fetchWithTimeout(apiUrl, { cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("API unavailable");
    return await response.json();
  } catch (error) {
    try {
      const fallback = await fetchWithTimeout("/data/inventory.json", { cache: "no-store", headers: { Accept: "application/json" } }, 5000);
      if (!fallback.ok) throw new Error("Fallback inventory unavailable");
      const data = await fallback.json();
      let items = data.items || [];
      if (params.category) items = items.filter(item => item.category === params.category);
      if (params.featured === "true") {
        items = items
          .filter(item => item.featured)
          .sort((a, b) => Number(a.featured_order || 999) - Number(b.featured_order || 999));
        return { items };
      }
      return { items: sortInventory(items) };
    } catch (fallbackError) {
      return { items: [], settings: {}, error: "Inventory is temporarily unavailable. Please refresh in a moment." };
    }
  }
}

function productPhotoAlt(item = {}, photo = {}, index = 0) {
  const source = `${photo?.src || ""} ${photo?.alt || ""}`;
  const side = /\bback\b/i.test(source) ? "back" : (/\bfront\b/i.test(source) ? "front" : (index === 0 ? "front" : `view ${index + 1}`));
  const title = String(item.name || photo?.alt || "Football jersey")
    .replace(/\s*\|\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `${title} soccer jersey ${side} view`;
}

function renderSlides(item) {
  const sold = !isAvailable(item);
  const newArrival = isNewArrival(item) ? '<p class="product-status new-arrival">New Arrival</p>' : "";
  return (item.photos || []).map((photo, index) => `
    <div class="slide${index === 0 ? " active" : ""}">
      ${responsiveInventoryImage(photo.src, productPhotoAlt(item, photo, index))}
      ${sold && index === 0 ? '<p class="product-status out-of-stock">Out of Stock</p>' : ""}
      ${index === 0 ? newArrival : ""}
    </div>`).join("");
}

function renderProductCard(item) {
  const available = isAvailable(item);
  const sizes = available ? displaySize(item) : "Sold out";
  const identity = productFilterIdentity(item);

  return `
    <article id="product-${escapeHtml(item.id)}" ${metaProductAttributes(item, available)} data-stock="${available ? "available" : "sold-out"}" data-category="${escapeHtml(item.category || "")}" data-search="${escapeHtml(searchText(item))}" data-size="${escapeHtml(filterSizeTokens(item).join("|"))}" data-size-display="${escapeHtml(sizes)}" data-id="${escapeHtml(item.id)}" data-player="${escapeHtml(identity.player)}" data-team="${escapeHtml(identity.team)}" data-competition="${escapeHtml(identity.competition)}" data-season="${escapeHtml(identity.season)}" data-filter-price="${identity.price ?? ""}" data-new-arrival="${isNewArrival(item) ? "true" : "false"}">
      <button class="favorite-toggle" type="button" data-favorite-product="${escapeHtml(item.id)}" aria-label="Save ${escapeHtml(item.name)}" aria-pressed="false"><span aria-hidden="true">&#9825;</span><small>Save</small></button>
      <div class="product-photo product-slider" data-slider>
        <div class="slides product-slides">${renderSlides(item)}</div>
        <div class="product-controls"><button data-prev type="button" aria-label="Previous photo">&lsaquo;</button><div class="slider-dots"></div><button data-next type="button" aria-label="Next photo">&rsaquo;</button></div>
      </div>
      <p class="notice category-notice">${escapeHtml(categoryLabel(item.category))}</p>
      ${item.category === "kids" ? '<p class="kit-included">Matching socks included</p>' : ""}
      ${available ? "" : '<p class="notice sold">Out of Stock</p>'}
      <h2><a class="product-title-link" href="${escapeHtml(productDetailsUrl(item.id))}">${escapeHtml(item.name)}</a></h2>
      ${sellsOnWebsite(item, available) ? "" : `<a class="product-details-button" href="${escapeHtml(productDetailsUrl(item.id))}" aria-label="${available ? "Choose a size for" : "View jersey details for"} ${escapeHtml(item.name)}">${available ? "Choose Size" : "View Jersey Details"} <span aria-hidden="true">&rarr;</span></a>`}
      <p data-card-size>${escapeHtml(sizes)}</p>
      ${sellsOnWebsite(item, available) ? renderWebsiteCheckout(item, available) : renderPlatformAvailability(item, available)}
    </article>`;
}

function renderFeaturedCard(item, index) {
  const available = isAvailable(item);
  const image = item.photos?.[0] || {};

  return `
    <article class="featured-card" ${metaProductAttributes(item, available)} data-stock="${available ? "available" : "sold-out"}">
      <button class="favorite-toggle" type="button" data-favorite-product="${escapeHtml(item.id)}" aria-label="Save ${escapeHtml(item.name)}" aria-pressed="false"><span aria-hidden="true">&#9825;</span><small>Save</small></button>
      ${responsiveInventoryImage(image.src, productPhotoAlt(item, image, 0), { sizes: "(max-width: 780px) 33vw, 340px" })}
      <div class="featured-copy">
        <span>FEATURED JERSEY ${String(index + 1).padStart(2, "0")}</span>
        <h3><a class="product-title-link" href="${escapeHtml(productDetailsUrl(item.id))}">${escapeHtml(item.name)}</a></h3>
        ${sellsOnWebsite(item, available) ? "" : `<a class="product-details-button" href="${escapeHtml(productDetailsUrl(item.id))}" aria-label="Choose a size for ${escapeHtml(item.name)}">Choose Size <span aria-hidden="true">&rarr;</span></a>`}
        <div class="featured-meta"><p>${escapeHtml(available ? displaySize(item) : "Sold out")}</p></div>
        ${sellsOnWebsite(item, available) ? renderWebsiteCheckout(item, available) : renderPlatformAvailability(item, available)}
      </div>
    </article>`;
}

function initSliders(root = document) {
  root.querySelectorAll("[data-slider]").forEach(slider => {
    if (slider.dataset.sliderReady) return;
    slider.dataset.sliderReady = "true";
    const slides = [...slider.querySelectorAll(".slide")];
    const dots = slider.querySelector(".slider-dots");
    const prev = slider.querySelector("[data-prev]");
    const next = slider.querySelector("[data-next]");
    if (!slides.length || !dots || !prev || !next) return;
    let current = 0;

    slides.forEach((_, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("aria-label", `Show slide ${index + 1}`);
      dot.addEventListener("click", () => show(index));
      dots.appendChild(dot);
    });

    const dotButtons = [...dots.children];
    function show(index) {
      current = (index + slides.length) % slides.length;
      slides.forEach((slide, slideIndex) => slide.classList.toggle("active", slideIndex === current));
      dotButtons.forEach((dot, dotIndex) => dot.classList.toggle("active", dotIndex === current));
    }

    prev.addEventListener("click", () => show(current - 1));
    next.addEventListener("click", () => show(current + 1));
    show(0);
  });
}

function initProductLightbox() {
  const gallery = document.querySelector("[data-product-gallery]");
  const triggers = gallery ? [...gallery.querySelectorAll("[data-product-gallery-open]")] : [];
  if (!gallery || !triggers.length || gallery.dataset.lightboxReady) return;
  gallery.dataset.lightboxReady = "true";

  const photos = triggers.map(trigger => {
    const image = trigger.querySelector("img");
    const caption = trigger.closest("figure")?.querySelector("figcaption")?.textContent?.trim() || "Jersey photo";
    return {
      src: image?.currentSrc || image?.src || "",
      alt: image?.alt || caption,
      caption
    };
  }).filter(photo => photo.src);
  if (!photos.length) return;

  const lightbox = document.createElement("div");
  lightbox.className = "product-lightbox";
  lightbox.dataset.productLightbox = "";
  lightbox.hidden = true;
  lightbox.innerHTML = `
    <section class="product-lightbox-dialog" role="dialog" aria-modal="true" aria-label="Jersey photo gallery">
      <button class="product-lightbox-close" type="button" aria-label="Close full-screen gallery">&times;</button>
      <button class="product-lightbox-nav product-lightbox-prev" type="button" aria-label="Previous jersey photo">&lsaquo;</button>
      <figure>
        <img data-product-lightbox-image src="" alt="">
        <figcaption><span data-product-lightbox-caption></span><small data-product-lightbox-count></small></figcaption>
      </figure>
      <button class="product-lightbox-nav product-lightbox-next" type="button" aria-label="Next jersey photo">&rsaquo;</button>
    </section>
  `;
  document.body.appendChild(lightbox);

  const dialog = lightbox.querySelector(".product-lightbox-dialog");
  const image = lightbox.querySelector("[data-product-lightbox-image]");
  const caption = lightbox.querySelector("[data-product-lightbox-caption]");
  const count = lightbox.querySelector("[data-product-lightbox-count]");
  const close = lightbox.querySelector(".product-lightbox-close");
  const previous = lightbox.querySelector(".product-lightbox-prev");
  const next = lightbox.querySelector(".product-lightbox-next");
  let current = 0;
  let lastTrigger = null;
  let touchStartX = 0;

  function show(index) {
    current = (index + photos.length) % photos.length;
    const photo = photos[current];
    image.src = photo.src;
    image.alt = photo.alt;
    caption.textContent = photo.caption;
    count.textContent = `${current + 1} / ${photos.length}`;
  }

  function setOpen(open, index = current, trigger = null) {
    if (open) {
      lastTrigger = trigger;
      show(index);
      lightbox.hidden = false;
      document.body.classList.add("product-lightbox-open");
      close.focus();
      return;
    }
    lightbox.hidden = true;
    document.body.classList.remove("product-lightbox-open");
    lastTrigger?.focus();
  }

  triggers.forEach((trigger, index) => {
    trigger.addEventListener("click", () => setOpen(true, Number(trigger.dataset.galleryIndex ?? index), trigger));
  });
  previous.addEventListener("click", () => show(current - 1));
  next.addEventListener("click", () => show(current + 1));
  close.addEventListener("click", () => setOpen(false));
  lightbox.addEventListener("click", event => {
    if (event.target === lightbox) setOpen(false);
  });
  dialog.addEventListener("touchstart", event => {
    touchStartX = event.changedTouches[0]?.clientX || 0;
  }, { passive: true });
  dialog.addEventListener("touchend", event => {
    const distance = (event.changedTouches[0]?.clientX || 0) - touchStartX;
    if (Math.abs(distance) < 45) return;
    show(distance > 0 ? current - 1 : current + 1);
  }, { passive: true });
  document.addEventListener("keydown", event => {
    if (lightbox.hidden) return;
    if (event.key === "Escape") setOpen(false);
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
  });

  previous.hidden = photos.length < 2;
  next.hidden = photos.length < 2;
}

function setupFilters(filterGroup, cards) {
  if (!filterGroup) return;
  const container = filterGroup.closest(".inventory-page");
  const scope = filterGroup.closest("[data-shop-all-controls]") || container || document;
  const stockButtons = [...scope.querySelectorAll("[data-stock-filter], [data-filter]")];
  const categoryButtons = [...scope.querySelectorAll("[data-category-filter]")];
  const sizeSelect = scope.querySelector("[data-size-filter]");
  const searchInput = scope.querySelector("[data-inventory-search]");
  cards.forEach((card, index) => {
    card.dataset.originalIndex = String(index);
    const titleLink = card.querySelector(".product-title-link");
    if (titleLink && !titleLink.dataset.originalTitle) titleLink.dataset.originalTitle = titleLink.textContent || "";
  });
  let emptyMessage = scope.querySelector("[data-filter-empty]") || container?.querySelector("[data-filter-empty]");
  if (!emptyMessage) {
    emptyMessage = document.createElement("p");
    emptyMessage.className = "inventory-filter-empty";
    emptyMessage.dataset.filterEmpty = "";
    emptyMessage.hidden = true;
    (scope.closest(".shop-all-controls") || filterGroup).insertAdjacentElement("afterend", emptyMessage);
  }

  let resultCount = scope.querySelector("[data-inventory-result-count]") || container?.querySelector("[data-inventory-result-count]");
  if (!resultCount) {
    resultCount = document.createElement("p");
    resultCount.className = "inventory-result-count";
    resultCount.dataset.inventoryResultCount = "";
    const updated = scope.querySelector("[data-inventory-updated]") || container?.querySelector("[data-inventory-updated]");
    if (updated) {
      updated.insertAdjacentElement("beforebegin", resultCount);
    } else {
      (scope.closest(".shop-all-controls") || filterGroup).insertAdjacentElement("afterend", resultCount);
    }
  }

  if (sizeSelect) {
    const options = [
      ["kids 24", "Kids 24"],
      ["kids 26", "Kids 26"],
      ["kids 28", "Kids 28"],
      ["small", "Small"],
      ["medium", "Medium"],
      ["large", "Large"],
      ["xl", "XL"],
      ["2xl", "2XL"],
      ["3xl", "3XL"],
      ["4xl", "4XL"]
    ];
    sizeSelect.innerHTML = '<option value="all">All Sizes</option>' + options.map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`).join("");
  }

  container?.querySelector("[data-advanced-filters]")?.remove();
  function selectedSizeLabel(value) {
    return { "kids 24": "Kids 24", "kids 26": "Kids 26", "kids 28": "Kids 28", small: "Small", medium: "Medium", large: "Large", xl: "XL", "2xl": "2XL", "3xl": "3XL", "4xl": "4XL", "xl+": "XL+" }[value] || "";
  }

  function setActive(buttons, selected) {
    buttons.forEach(button => button.classList.toggle("active", button === selected));
  }

  function apply() {
    const activeStock = scope.querySelector("[data-stock-filter].active, [data-filter].active")?.dataset.stockFilter || scope.querySelector("[data-stock-filter].active, [data-filter].active")?.dataset.filter || "all";
    const activeCategory = scope.querySelector("[data-category-filter].active")?.dataset.categoryFilter || "all";
    const selectedSize = sizeSelect?.value || "all";
    const query = (searchInput?.value || "").trim();
    let visibleCount = 0;
    let availableMatchCount = 0;
    let soldOutMatchCount = 0;
    let selectedSizeCount = 0;
    let selectedSizeAvailableCount = 0;

    cards.forEach(card => {
      const stockMatch = activeStock === "all" || card.dataset.stock === activeStock;
      const categoryMatch = activeCategory === "all" || card.dataset.category === activeCategory;
      const sizeTokens = (card.dataset.size || "").split("|").filter(Boolean);
      const sizeMatch = selectedSize === "all" || sizeTokens.includes(selectedSize) || (selectedSize === "xl" && sizeTokens.includes("xl+"));
      const score = searchScore(card, query);
      const searchMatch = score > 0;
      card.dataset.searchScore = String(score);
      const advancedMatch = true;
      const baseMatch = categoryMatch && sizeMatch && searchMatch && advancedMatch;

      if (baseMatch) {
        if (card.dataset.stock === "available") availableMatchCount += 1;
        if (card.dataset.stock === "sold-out") soldOutMatchCount += 1;
      }

      if (selectedSize !== "all" && categoryMatch && searchMatch && sizeMatch) {
        selectedSizeCount += 1;
        if (card.dataset.stock === "available") selectedSizeAvailableCount += 1;
      }

      card.hidden = !stockMatch || !categoryMatch || !sizeMatch || !searchMatch || !advancedMatch;
      const sizeText = card.querySelector("[data-card-size]");
      if (sizeText) {
        sizeText.textContent = selectedSize === "all"
          ? card.dataset.sizeDisplay || ""
          : selectedSizeLabel(selectedSize);
      }
      if (!card.hidden) visibleCount += 1;
      highlightCardTitle(card, query);
    });

    const cardParents = [...new Set(cards.map(card => card.parentElement).filter(Boolean))];
    for (const parent of cardParents) {
      const ordered = cards
        .filter(card => card.parentElement === parent)
        .slice()
        .sort((a, b) => {
          if (query) {
            const scoreDifference = Number(b.dataset.searchScore || 0) - Number(a.dataset.searchScore || 0);
            if (scoreDifference) return scoreDifference;
          }
          return Number(a.dataset.originalIndex || 0) - Number(b.dataset.originalIndex || 0);
        });
      parent.append(...ordered);
    }

    const sizeLabel = selectedSizeLabel(selectedSize);
    const sizeSuffix = selectedSize !== "all" && sizeLabel ? ` in ${sizeLabel}` : "";
    if (resultCount) {
      const count = activeStock === "sold-out" ? soldOutMatchCount : availableMatchCount;
      const noun = count === 1 ? "jersey" : "jerseys";
      resultCount.textContent = activeStock === "sold-out"
        ? `${count} sold-out ${noun} shown${sizeSuffix}`
        : `${count} ${noun} available${sizeSuffix}`;
    }

    if (emptyMessage) {
      let message = "";
      if (visibleCount === 0 && selectedSize !== "all" && selectedSizeCount === 0) {
        message = "No jersey is currently available in that size.";
      } else if (selectedSize !== "all" && selectedSizeAvailableCount === 0) {
        message = `All jerseys in ${sizeLabel} are sold out.`;
      } else if (visibleCount === 0) {
        message = "No jerseys match those filters.";
      }
      emptyMessage.textContent = message;
      emptyMessage.hidden = !message;
    }
  }

  stockButtons.forEach(button => {
    button.addEventListener("click", () => {
      setActive(stockButtons, button);
      apply();
    });
  });
  categoryButtons.forEach(button => {
    button.addEventListener("click", () => {
      setActive(categoryButtons, button);
      apply();
    });
  });
  sizeSelect?.addEventListener("change", apply);
  searchInput?.addEventListener("input", apply);
  const requestedStock = new URLSearchParams(window.location.search).get("stock");
  if (requestedStock === "available" || requestedStock === "sold-out") {
    const requestedButton = stockButtons.find(button => (button.dataset.stockFilter || button.dataset.filter) === requestedStock);
    if (requestedButton) setActive(stockButtons, requestedButton);
  }
  apply();
}

async function renderInventoryGrids() {
  const grids = [...document.querySelectorAll("[data-inventory-grid]")];
  await Promise.all(grids.map(async grid => {
    const params = grid.dataset.category ? { category: grid.dataset.category } : {};
    const data = await fetchInventory(params);
    if (data.error) {
      grid.innerHTML = `<p class="inventory-error" role="alert">${escapeHtml(data.error)}</p>`;
      return;
    }
    const items = sortInventory(data.items || []);
    items.forEach(item => STOREFRONT_PRODUCTS.set(String(item.id), item));
    grid.innerHTML = items.map(renderProductCard).join("");
    window.JerseysMetaPixel?.observeProducts(grid);
    window.JerseysAnalytics?.observeProducts(grid);
    window.JerseysAnalytics?.setupSearchTracking(grid.closest(".inventory-page") || document);
    const updated = grid.closest(".inventory-page")?.querySelector("[data-inventory-updated]");
    if (updated) updated.textContent = formatInventoryUpdated(data.settings?.inventory_updated_at || data.updated_at || "");
    initSliders(grid);
    setupFilters(grid.closest(".inventory-page")?.querySelector(".inventory-filter, .shop-all-controls"), [...grid.querySelectorAll("article")]);
    focusRequestedCatalogProduct(grid);
    window.JerseysFavorites?.refresh();
  }));
}

async function renderFeaturedGrid() {
  const grid = document.querySelector("[data-featured-grid]");
  if (!grid) return;
  const data = await fetchHomepageInventory();
  if (data.error) {
    grid.innerHTML = `<p class="inventory-error" role="alert">${escapeHtml(data.error)}</p>`;
    return;
  }
  let items = [...(data.items || [])]
    .filter(item => item.featured && isAvailable(item))
    .sort((a, b) => Number(a.featured_order || 999) - Number(b.featured_order || 999))
    .slice(0, 3);
  if (!items.length) {
    const all = await fetchAllInventory();
    items = fallbackFeaturedItems(all.items || []);
  }
  items.forEach(item => STOREFRONT_PRODUCTS.set(String(item.id), item));
  grid.innerHTML = items.length
    ? items.map(renderFeaturedCard).join("")
    : '<p class="inventory-empty">New jerseys are coming soon. Check back for the next available drop.</p>';
  window.JerseysMetaPixel?.observeProducts(grid);
  window.JerseysAnalytics?.observeProducts(grid);
  window.JerseysFavorites?.refresh();
}

function formatFeedbackDate(value = "") {
  if (!value) return "";
  const date = new Date(String(value).endsWith("Z") ? value : value + "Z");
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

function marketplaceFeedbackSlide(item, marketplace, index) {
  const isDepop = marketplace === "depop";
  const marketplaceLabel = isDepop ? "Depop" : "eBay";
  const iconClass = isDepop ? "depop-icon" : "ebay-icon";
  const stars = Math.min(5, Math.max(1, Number(item.star_rating || 5)));
  const title = item.listing_title && item.listing_title !== "Depop purchase"
    ? item.listing_title
    : `${marketplaceLabel} buyer review`;
  const dateLabel = isDepop ? "" : formatFeedbackDate(item.feedback_date);

  return `
    <div class="slide${index === 0 ? " active" : ""}">
      <article class="review-proof-card marketplace-review-card ${escapeHtml(marketplace)}-review-card">
        <div class="review-card-top">
          <i class="brand-icon ${iconClass}" aria-hidden="true">${isDepop ? "d" : "e"}</i>
          <span class="review-stars" aria-label="${stars} out of 5 stars">${"&#9733;".repeat(stars)}</span>
        </div>
        <p class="review-market">Verified ${marketplaceLabel} Feedback</p>
        <h4>${escapeHtml(title)}</h4>
        <blockquote>&ldquo;${escapeHtml(item.comment || "")}&rdquo;</blockquote>
        <div class="marketplace-review-footer">
          <span>Verified ${marketplaceLabel} Buyer</span>
          ${dateLabel ? `<time datetime="${escapeHtml(item.feedback_date || "")}">${escapeHtml(dateLabel)}</time>` : ""}
        </div>
      </article>
    </div>`;
}

async function loadMarketplaceFeedback(marketplace) {
  const slides = document.querySelector(`[data-marketplace-feedback="${marketplace}"]`);
  if (!slides) return;
  if (marketplace === "ebay") {
    slides.innerHTML = '<div class="slide active"><p class="marketplace-feedback-loading">Loading approved eBay feedback...</p></div>';
  }

  try {
    const response = await fetchWithTimeout(`/api/${marketplace}-feedback`, {
      cache: "no-store",
      headers: { Accept: "application/json" }
    });
    if (!response.ok) throw new Error("Feedback unavailable");
    const data = await response.json();
    const feedback = Array.isArray(data.feedback) ? data.feedback : [];
    if (!feedback.length) {
      if (marketplace === "ebay") {
        slides.innerHTML = '<div class="slide active"><p class="marketplace-feedback-loading">Approved eBay feedback will appear here.</p></div>';
      }
      return;
    }

    slides.innerHTML = feedback.map((item, index) => marketplaceFeedbackSlide(item, marketplace, index)).join("");
  } catch (error) {
    if (marketplace === "ebay") {
      slides.innerHTML = '<div class="slide active"><p class="marketplace-feedback-loading">eBay feedback is temporarily unavailable.</p></div>';
    }
  }
}

async function renderMarketplaceFeedback() {
  await Promise.all([
    loadMarketplaceFeedback("ebay"),
    loadMarketplaceFeedback("depop")
  ]);
}

applyEbayPaused();
// Pages with shopify-cart.js let it decide after checking checkout status, so
// visitors don't see a "Depop only" banner flash before the live wording.
if (!document.querySelector('script[src*="shopify-cart.js"]')) applyTemporaryPurchaseMode();
initProductLightbox();
renderInventoryGrids();
renderFeaturedGrid();
renderMarketplaceFeedback().finally(() => {
  initSliders();
  initReviewLightbox();
});
function initReviewLightbox() {
  const triggers = document.querySelectorAll("[data-review-lightbox]");
  if (!triggers.length) return;

  const lightbox = document.createElement("div");
  lightbox.className = "review-lightbox";
  lightbox.hidden = true;
  lightbox.innerHTML = `
    <div class="review-lightbox-card" role="dialog" aria-modal="true" aria-label="Review proof preview">
      <div class="review-lightbox-head">
        <div>
          <span data-review-market></span>
          <h3 data-review-product></h3>
        </div>
        <button class="review-lightbox-close" type="button" aria-label="Close review preview">&times;</button>
      </div>
      <div class="review-lightbox-proof">
        <img class="review-lightbox-image" data-review-proof-image alt="" hidden>
        <span class="review-stars">&#9733;&#9733;&#9733;&#9733;&#9733;</span>
        <blockquote data-review-copy></blockquote>
      </div>
    </div>
  `;
  document.body.appendChild(lightbox);

  const market = lightbox.querySelector("[data-review-market]");
  const product = lightbox.querySelector("[data-review-product]");
  const copy = lightbox.querySelector("[data-review-copy]");
  const proofImage = lightbox.querySelector("[data-review-proof-image]");
  const close = lightbox.querySelector(".review-lightbox-close");

  function setOpen(open) {
    lightbox.hidden = !open;
    document.body.classList.toggle("help-modal-open", open);
  }

  triggers.forEach(button => {
    button.addEventListener("click", () => {
      market.textContent = `Verified ${button.dataset.marketplace || "Marketplace"} Review`;
      product.textContent = button.dataset.product || "Buyer Review";
      copy.textContent = button.dataset.review || "";
      if (proofImage) {
        const imageSrc = button.dataset.proofImage || "";
        proofImage.hidden = !imageSrc;
        if (imageSrc) {
          proofImage.src = imageSrc;
          proofImage.alt = `${button.dataset.marketplace || "Marketplace"} review proof screenshot`;
        }
      }
      setOpen(true);
      close.focus();
    });
  });

  close.addEventListener("click", () => setOpen(false));
  lightbox.addEventListener("click", event => {
    if (event.target === lightbox) setOpen(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !lightbox.hidden) setOpen(false);
  });
}

function createFavoritesManager() {
  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
      return Array.isArray(value) ? value.slice(0, 30) : [];
    } catch {
      return [];
    }
  }

  function write(items) {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(items.slice(0, 30)));
      return true;
    } catch {
      return false;
    }
  }

  const root = document.createElement("div");
  root.className = "favorites-widget";
  root.innerHTML = `
    <button class="favorites-launcher" type="button" aria-label="Open saved jerseys" aria-expanded="false"><span aria-hidden="true">&#9825;</span><b>Saved Jerseys</b><small data-favorites-count>0</small></button>
    <div class="favorites-overlay" data-favorites-overlay hidden></div>
    <section class="favorites-panel" aria-label="Saved jerseys" hidden>
      <header><div><span>Your shortlist</span><h2>Saved Jerseys</h2></div><button type="button" data-favorites-close aria-label="Close saved jerseys">&times;</button></header>
      <p>Saved only on this device. Choose sizes, then send one combined request.</p>
      <div class="favorites-list" data-favorites-list></div>
      <footer><button type="button" data-favorites-request>Request Saved Jerseys on Instagram</button><button type="button" data-favorites-clear>Clear all</button></footer>
    </section>`;
  document.body.appendChild(root);
  const launcher = root.querySelector(".favorites-launcher");
  const panel = root.querySelector(".favorites-panel");
  const overlay = root.querySelector("[data-favorites-overlay]");
  const list = root.querySelector("[data-favorites-list]");
  const count = root.querySelector("[data-favorites-count]");

  function productRecord(id, trigger = null) {
    const item = STOREFRONT_PRODUCTS.get(String(id));
    const context = trigger?.closest("[data-meta-product]") || document.querySelector(`[data-meta-product][data-product-id="${CSS.escape(String(id))}"]`);
    const image = context?.querySelector("img") || context?.closest(".product-landing-card")?.querySelector(".product-detail-gallery img");
    return {
      product_id: String(id),
      product_name: item?.name || context?.dataset.productName || String(id),
      image: inventoryImageSrc(item?.photos?.[0]?.src || image?.getAttribute("src") || ""),
      sizes: item ? activeSizes(item) : String(context?.dataset.productSizes || "").split("|").filter(Boolean)
    };
  }

  function setOpen(open) {
    panel.hidden = !open;
    overlay.hidden = !open;
    launcher.setAttribute("aria-expanded", String(open));
    root.classList.toggle("open", open);
    if (open) render();
  }

  function render() {
    const saved = read();
    count.textContent = String(saved.length);
    launcher.hidden = saved.length === 0 && !document.querySelector("[data-favorite-product]");
    document.querySelectorAll("[data-favorite-product]").forEach(button => {
      const active = saved.some(item => item.product_id === button.dataset.favoriteProduct);
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      const icon = button.querySelector("span");
      const label = button.querySelector("small");
      if (icon) icon.innerHTML = active ? "&#9829;" : "&#9825;";
      if (label) label.textContent = active ? "Saved" : "Save";
    });
    list.innerHTML = saved.length ? saved.map(item => {
      const current = STOREFRONT_PRODUCTS.get(item.product_id);
      const record = current ? productRecord(item.product_id) : item;
      const sizes = record.sizes || [];
      return `<article data-favorite-row="${escapeHtml(item.product_id)}">
        ${record.image ? `<img src="${escapeHtml(record.image)}" alt="${escapeHtml(record.product_name)}">` : ""}
        <div><h3>${escapeHtml(record.product_name)}</h3><label>Requested size<select data-favorite-size><option value="">Any size</option>${sizes.map(size => `<option value="${escapeHtml(size)}">${escapeHtml(size)}</option>`).join("")}</select></label></div>
        <button type="button" data-favorite-remove aria-label="Remove ${escapeHtml(record.product_name)}">&times;</button>
      </article>`;
    }).join("") : '<p class="favorites-empty">Tap the heart on a jersey to build your shortlist.</p>';
    root.querySelector("[data-favorites-request]").disabled = !saved.length;
    root.querySelector("[data-favorites-clear]").disabled = !saved.length;
  }

  document.addEventListener("click", event => {
    const button = event.target.closest?.("[data-favorite-product]");
    if (!button) return;
    event.preventDefault();
    const id = button.dataset.favoriteProduct;
    const saved = read();
    const index = saved.findIndex(item => item.product_id === id);
    if (index >= 0) saved.splice(index, 1);
    else saved.push(productRecord(id, button));
    write(saved);
    render();
  });
  launcher.addEventListener("click", () => setOpen(panel.hidden));
  overlay.addEventListener("click", () => setOpen(false));
  root.querySelector("[data-favorites-close]").addEventListener("click", () => setOpen(false));
  list.addEventListener("click", event => {
    const row = event.target.closest("[data-favorite-row]");
    if (!row || !event.target.closest("[data-favorite-remove]")) return;
    write(read().filter(item => item.product_id !== row.dataset.favoriteRow));
    render();
  });
  root.querySelector("[data-favorites-clear]").addEventListener("click", () => { write([]); render(); });
  root.querySelector("[data-favorites-request]").addEventListener("click", () => {
    const saved = read();
    const products = saved.map(item => {
      const row = list.querySelector(`[data-favorite-row="${CSS.escape(item.product_id)}"]`);
      return {
        product_id: item.product_id,
        product_name: item.product_name,
        requested_size: row?.querySelector("[data-favorite-size]")?.value || ""
      };
    });
    setOpen(false);
    window.JerseysHelp?.openCombined(products);
  });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !panel.hidden) setOpen(false); });
  render();
  return { refresh: render };
}

function createHelpWidget() {
  const instagramUrl = "https://www.instagram.com/jerseysfrmjb/";
  if (!document.querySelector('link[data-help-widget-style]')) {
    const widgetStyle = document.createElement("link");
    widgetStyle.rel = "stylesheet";
    widgetStyle.href = "/help-widget.css?v=site-audit-1";
    widgetStyle.dataset.helpWidgetStyle = "";
    document.head.appendChild(widgetStyle);
  }
  const widget = document.createElement("div");
  widget.className = "help-widget";
  widget.innerHTML = `
    <button class="help-widget-button" type="button" aria-expanded="false">
      <span class="help-widget-button-icon" aria-hidden="true">+</span>
      <span>Message or Request</span>
    </button>
    <div class="help-widget-overlay" data-help-overlay hidden></div>
    <section class="help-widget-panel" aria-label="JerseysFrmJB requests and help" hidden>
      <div class="help-widget-head">
        <div>
          <span>Instagram &amp; Requests</span>
          <h2>Message us or send a request.</h2>
        </div>
        <button class="help-widget-close" type="button" aria-label="Close message form">&times;</button>
      </div>
      <p class="help-widget-copy">For quick questions, sizing, or order help, message @jerseysfrmjb directly. For a specific jersey or restock request, use the form below and we&rsquo;ll reply on Instagram.</p>
      <div class="help-instagram-note">
        <span aria-hidden="true">IG</span>
        <div><strong>DM @jerseysfrmjb directly</strong><small>The fastest way to ask a quick question.</small></div>
        <a class="help-instagram-link" href="${instagramUrl}" target="_blank" rel="noopener">Open Instagram</a>
      </div>
      <div class="help-request-divider"><span>Or send a structured request</span></div>
      <form class="help-widget-form" data-help-form>
        <input type="text" name="website" autocomplete="off" tabindex="-1" aria-hidden="true">
        <input type="hidden" name="product_id">
        <input type="hidden" name="product_name">
        <input type="hidden" name="request_type" value="">
        <input type="hidden" name="contact_preference" value="instagram">
        <aside class="help-product-context" data-help-product-context hidden>
          <img src="" alt="" data-help-product-image>
          <div><small>Selected jersey</small><strong data-help-product-name></strong></div>
          <button type="button" data-help-clear-product aria-label="Remove selected jersey">&times;</button>
        </aside>
        <fieldset class="help-request-chooser">
          <legend>What do you need?</legend>
          <div class="help-request-choices">
            <button type="button" data-help-request-type="jersey_request" aria-pressed="false"><span aria-hidden="true">+</span><strong>Request a Jersey</strong><small>Ask for a player, team, or season</small></button>
            <button type="button" data-help-request-type="restock_request" aria-pressed="false"><span aria-hidden="true">&#8635;</span><strong>Restock Request</strong><small>Tell us what should come back</small></button>
            <button type="button" data-help-request-type="size_question" aria-pressed="false"><span aria-hidden="true">&#8596;</span><strong>Sizing Help</strong><small>Get help choosing your size</small></button>
            <button type="button" data-help-request-type="order_help" aria-pressed="false"><span aria-hidden="true">#</span><strong>Order Help</strong><small>Ask about an existing purchase</small></button>
          </div>
        </fieldset>
        <div class="help-request-details" data-help-details hidden>
          <label>Instagram username <small>(where the reply will be sent)</small>
            <input name="instagram_username" type="text" placeholder="@username" autocomplete="username" required>
          </label>
          <label data-help-jersey-field><span data-help-jersey-label>Jersey or request</span>
            <input name="jersey_request" type="text" placeholder="Example: Messi Argentina Home" required>
          </label>
          <label data-help-size-field>Size <small>(optional)</small>
            <input name="size" type="text" placeholder="Example: M">
          </label>
          <label data-help-marketplace-field>Preferred marketplace <small>(optional)</small>
            <select name="marketplace_preference">
              <option value="">No preference</option>
              <option value="eBay">eBay</option>
              <option value="Depop">Depop</option>
              <option value="Other">Other</option>
            </select>
          </label>
          <label>Message
            <textarea name="message" rows="4" placeholder="Tell us what you are looking for." required></textarea>
          </label>
          <button class="help-submit" type="submit">Send Request</button>
          <p class="help-widget-status" data-help-status role="status"></p>
        </div>
      </form>
      <div class="help-widget-success" data-help-success hidden>
        <span class="help-success-icon" aria-hidden="true">&#10003;</span>
        <h3>Request received</h3>
        <p data-help-success-message>Thanks! Your request has been received.</p>
        <dl class="help-success-summary">
          <div><dt>Request</dt><dd data-help-success-id></dd></div>
          <div><dt>Type</dt><dd data-help-success-type></dd></div>
          <div><dt>Jersey / order</dt><dd data-help-success-jersey></dd></div>
          <div><dt>Instagram</dt><dd data-help-success-instagram></dd></div>
        </dl>
        <div class="help-success-actions">
          <a class="help-instagram-link" href="${instagramUrl}" target="_blank" rel="noopener">Open Instagram</a>
          <button type="button" data-help-send-another>Send Another Request</button>
        </div>
      </div>
    </section>
  `;

  document.body.appendChild(widget);

  const toggle = widget.querySelector(".help-widget-button");
  const panel = widget.querySelector(".help-widget-panel");
  const overlay = widget.querySelector("[data-help-overlay]");
  const close = widget.querySelector(".help-widget-close");
  const form = widget.querySelector("[data-help-form]");
  const status = widget.querySelector("[data-help-status]");
  const success = widget.querySelector("[data-help-success]");
  const submit = widget.querySelector(".help-submit");
  const successMessage = widget.querySelector("[data-help-success-message]");
  const successId = widget.querySelector("[data-help-success-id]");
  const successType = widget.querySelector("[data-help-success-type]");
  const successJersey = widget.querySelector("[data-help-success-jersey]");
  const successInstagram = widget.querySelector("[data-help-success-instagram]");
  const sendAnother = widget.querySelector("[data-help-send-another]");
  const requestTypeInput = form.elements.request_type;
  const requestTypeButtons = [...widget.querySelectorAll("[data-help-request-type]")];
  const requestDetails = widget.querySelector("[data-help-details]");
  const jerseyLabel = widget.querySelector("[data-help-jersey-label]");
  const sizeField = widget.querySelector("[data-help-size-field]");
  const marketplaceField = widget.querySelector("[data-help-marketplace-field]");
  const productContext = widget.querySelector("[data-help-product-context]");
  const productImage = widget.querySelector("[data-help-product-image]");
  const productName = widget.querySelector("[data-help-product-name]");
  const clearProduct = widget.querySelector("[data-help-clear-product]");
  const defaultSubmitText = submit.textContent;
  let sent = false;
  let submitting = false;
  let touchStartY = 0;
  let combinedProducts = [];
  const pageProducts = [...document.querySelectorAll("[data-meta-product]")];
  const pageProduct = pageProducts.length === 1 ? pageProducts[0] : null;
  const requestTypes = {
    jersey_request: {
      label: "Jersey you’re looking for",
      placeholder: "Example: Messi Argentina Home",
      message: "Tell us the player, team, season, or version you want.",
      size: true,
      marketplace: true
    },
    restock_request: {
      label: "Jersey to restock",
      placeholder: "Choose the selected jersey or enter another",
      message: "Tell us which size you need and any other details.",
      size: true,
      marketplace: true
    },
    size_question: {
      label: "Jersey you need sizing help with",
      placeholder: "Choose the selected jersey or enter its name",
      message: "Share your usual size or the fit you prefer.",
      size: true,
      marketplace: false
    },
    order_help: {
      label: "Order or jersey",
      placeholder: "Example: eBay order or jersey name",
      message: "Tell us where you ordered and what you need help with. Do not include payment details.",
      size: false,
      marketplace: false
    }
  };

  function pageProductImage(product) {
    if (!product) return null;
    return product.querySelector("img")
      || product.closest(".product-landing-card")?.querySelector(".product-detail-gallery img")
      || product.closest("article")?.querySelector("img");
  }

  function applyProductContext(product = pageProduct) {
    combinedProducts = [];
    const id = product?.dataset.productId || "";
    const name = product?.dataset.productName || "";
    const image = pageProductImage(product);
    form.elements.product_id.value = id;
    form.elements.product_name.value = name;
    if (name) form.elements.jersey_request.value = name;
    productContext.hidden = !name;
    productName.textContent = name;
    if (image?.src) {
      productImage.src = image.currentSrc || image.src;
      productImage.alt = name ? `${name} product photo` : "Selected jersey";
      productImage.hidden = false;
    } else {
      productImage.removeAttribute("src");
      productImage.alt = "";
      productImage.hidden = true;
    }
  }

  function clearProductContext() {
    combinedProducts = [];
    form.elements.product_id.value = "";
    form.elements.product_name.value = "";
    form.elements.jersey_request.value = "";
    productContext.hidden = true;
    productImage.removeAttribute("src");
    productImage.alt = "";
  }

  function chooseRequestType(type, focusDetails = true) {
    const config = requestTypes[type];
    if (!config) return;
    requestTypeInput.value = type;
    requestTypeButtons.forEach(button => {
      const selected = button.dataset.helpRequestType === type;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    jerseyLabel.textContent = config.label;
    form.elements.jersey_request.placeholder = config.placeholder;
    form.elements.message.placeholder = config.message;
    sizeField.hidden = !config.size;
    marketplaceField.hidden = !config.marketplace;
    if (!config.size) form.elements.size.value = "";
    if (!config.marketplace) form.elements.marketplace_preference.value = "";
    requestDetails.hidden = false;
    if (focusDetails) {
      window.setTimeout(() => form.elements.instagram_username.focus(), 80);
    }
  }

  function resetRequestFlow() {
    sent = false;
    form.reset();
    form.hidden = false;
    success.hidden = true;
    requestDetails.hidden = true;
    requestTypeButtons.forEach(button => {
      button.classList.remove("active");
      button.setAttribute("aria-pressed", "false");
    });
    status.textContent = "";
    status.className = "help-widget-status";
    applyProductContext();
  }

  applyProductContext();

  function setOpen(open) {
    panel.hidden = !open;
    overlay.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    widget.classList.toggle("open", open);
    document.body.classList.toggle("help-modal-open", open);
    if (open) {
      window.setTimeout(() => {
        if (sent) sendAnother?.focus();
        else if (requestDetails.hidden) requestTypeButtons[0]?.focus();
        else form.elements.instagram_username?.focus();
      }, 80);
    }
  }

  function openCombined(products = []) {
    combinedProducts = Array.isArray(products) ? products.filter(product => product?.product_id || product?.product_name).slice(0, 20) : [];
    if (!combinedProducts.length) return;
    form.elements.product_id.value = "";
    form.elements.product_name.value = `${combinedProducts.length} saved jerseys`;
    form.elements.jersey_request.value = combinedProducts.map(product => product.product_name).join(", ");
    productContext.hidden = false;
    productName.textContent = `${combinedProducts.length} saved jerseys`;
    productImage.hidden = true;
    form.elements.message.value = `I would like to request these saved jerseys: ${combinedProducts.map(product => `${product.product_name}${product.requested_size ? ` (${product.requested_size})` : ""}`).join("; ")}.`;
    setOpen(true);
    chooseRequestType("jersey_request", true);
  }

  window.JerseysHelp = { openCombined };

  toggle.addEventListener("click", () => setOpen(panel.hidden));
  document.addEventListener("click", event => {
    const button = event.target.closest?.("[data-open-help]");
    if (!button) return;
    event.preventDefault();
    const selectedProduct = button.closest("[data-meta-product]") || pageProduct;
    if (selectedProduct) applyProductContext(selectedProduct);
    setOpen(true);
    const label = String(button.textContent || "").toLowerCase();
    const requestedType = button.dataset.helpRequestType
      || (label.includes("jersey") || label.includes("request") ? "jersey_request" : "");
    if (requestedType) chooseRequestType(requestedType, true);
  });
  requestTypeButtons.forEach(button => {
    button.addEventListener("click", () => chooseRequestType(button.dataset.helpRequestType));
  });
  clearProduct?.addEventListener("click", clearProductContext);
  sendAnother?.addEventListener("click", () => {
    resetRequestFlow();
    requestTypeButtons[0]?.focus();
  });
  close.addEventListener("click", () => setOpen(false));
  overlay.addEventListener("click", () => setOpen(false));

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) setOpen(false);
  });

  panel.addEventListener("touchstart", event => {
    touchStartY = event.touches?.[0]?.clientY || 0;
  }, { passive: true });

  panel.addEventListener("touchend", event => {
    const endY = event.changedTouches?.[0]?.clientY || 0;
    if (touchStartY && endY - touchStartY > 90 && panel.scrollTop < 8) {
      setOpen(false);
    }
    touchStartY = 0;
  }, { passive: true });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (sent || submitting) return;
    if (!requestTypes[requestTypeInput.value]) {
      status.textContent = "Choose what you need help with first.";
      status.className = "help-widget-status error";
      requestTypeButtons[0]?.focus();
      return;
    }

    status.textContent = "Sending...";
    status.className = "help-widget-status";
    submit.disabled = true;
    submit.textContent = "Sending...";
    submitting = true;

    try {
      const body = Object.fromEntries(new FormData(form).entries());
      if (combinedProducts.length) body.products = combinedProducts;
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.error) throw new Error(data.error || "Message failed");
      sent = true;
      status.textContent = "";
      status.className = "help-widget-status";
      form.reset();
      form.hidden = true;
      success.hidden = false;
      successMessage.textContent = data.request_id
        ? `Thanks! Request #${data.request_id} has been received. I’ll reply to your Instagram account.`
        : "Thanks! Your request has been received. I’ll reply to your Instagram account.";
      successId.textContent = data.request_id ? `#${data.request_id}` : "Submitted";
      successType.textContent = requestTypeButtons.find(button => button.dataset.helpRequestType === body.request_type)?.querySelector("strong")?.textContent || "Customer request";
      successJersey.textContent = body.jersey_request || "Not specified";
      successInstagram.textContent = `@${String(body.instagram_username || "").replace(/^@+/, "")}`;
    } catch (error) {
      status.textContent = error.message || "Message could not send right now. Please try again.";
      status.classList.add("error");
      submit.disabled = false;
    } finally {
      submitting = false;
      submit.textContent = defaultSubmitText;
      if (!sent) submit.disabled = false;
    }
  });
}

window.JerseysFavorites = createFavoritesManager();
createHelpWidget();

const contactForm = document.querySelector("[data-contact-form]");
if (contactForm) {
  const status = contactForm.querySelector("[data-form-status]");
  const button = contactForm.querySelector("button[type='submit']");
  const endpoint = "https://formsubmit.co/ajax/ea2a0d2ec2d90eeae272b9a983fa788c";

  contactForm.addEventListener("submit", async event => {
    event.preventDefault();
    status.textContent = "Sending...";
    status.className = "form-status";
    button.disabled = true;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Accept": "application/json" },
        body: new FormData(contactForm)
      });

      if (!response.ok) throw new Error("Message failed");
      contactForm.reset();
      status.textContent = "Thanks! Your message has been sent. I'll get back to you as soon as possible.";
      status.classList.add("success");
    } catch (error) {
      status.textContent = "Message could not send right now. Please try again or DM @jerseysfrmjb on Instagram.";
      status.classList.add("error");
    } finally {
      button.disabled = false;
    }
  });
}
