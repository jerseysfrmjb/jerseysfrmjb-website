import { holidayBannerMarkup } from "../_holiday.js";
import {
  buildJerseyDescription,
  extractSeason,
  inferCompetition,
  inferProductIdentity,
  productLandingUrl,
  seoPlayerName,
  seoTeamName,
  slugifySeo,
  US_SHIPPING_PRICE
} from "../api/catalog/_products.js";

const DEFAULT_SITE_ORIGIN = "https://jerseysfrmjb.com";
const PUBLIC_DEPOP_ONLY = true;
const SIZE_ORDER = ["24", "26", "28", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
const SIZE_LABELS = {
  "24": "Kids 24",
  "26": "Kids 26",
  "28": "Kids 28",
  S: "Small",
  M: "Medium",
  L: "Large",
  XL: "Extra Large",
  "2XL": "2XL",
  "3XL": "3XL",
  "4XL": "4XL"
};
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
const MARKETPLACES = [
  {
    name: "Depop",
    key: "depop",
    icon: "\u{1F6CD}",
    hosts: ["depop.com"],
    defaultUrl: "https://www.depop.com/jerseysfrmjb/"
  }
];

function parseJson(value, fallback) {
  try {
    return JSON.parse(value || "");
  } catch {
    return fallback;
  }
}

function escapeHtml(value = "") {
  return String(value).replace(
    /[&<>"']/g,
    character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]
  );
}

function jsonForHtml(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

function normalizeSiteOrigin(value = "") {
  try {
    const url = new URL(value || DEFAULT_SITE_ORIGIN);
    return url.protocol === "https:" ? url.origin : DEFAULT_SITE_ORIGIN;
  } catch {
    return DEFAULT_SITE_ORIGIN;
  }
}

function numericPrice(value) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function formatPrice(value) {
  return numericPrice(value)?.toFixed(2) || "";
}

function normalizeSizes(raw = {}, fallbackSize = "", fallbackQuantity = 0) {
  const sizes = {};
  for (const size of SIZE_ORDER) {
    const quantity = Math.max(0, Math.floor(Number(raw?.[size] || 0)));
    if (quantity > 0) sizes[size] = quantity;
  }

  if (!Object.keys(sizes).length && Number(fallbackQuantity) > 0) {
    const matches = SIZE_WORDS
      .filter(([, pattern]) => pattern.test(String(fallbackSize)))
      .map(([size]) => size);
    if (matches.length) {
      const quantity = Math.max(1, Math.floor(Number(fallbackQuantity) / matches.length));
      for (const size of matches) sizes[size] = quantity;
    }
  }

  return sizes;
}

function totalQuantity(sizes = {}, fallbackQuantity = 0) {
  const sizeTotal = SIZE_ORDER.reduce(
    (total, size) => total + Math.max(0, Math.floor(Number(sizes[size] || 0))),
    0
  );
  return sizeTotal || Math.max(0, Math.floor(Number(fallbackQuantity || 0)));
}

function categoryDetails(category = "") {
  if (category === "world") {
    return {
      label: "International Team Jersey",
      href: "/worldcup-jerseys"
    };
  }
  if (category === "retro") {
    return {
      label: "Retro Jersey",
      href: "/retro-jerseys"
    };
  }
  if (category === "kids") {
    return {
      label: "Kids Kits",
      href: "/kids-kits"
    };
  }
  return {
    label: "Club Jersey",
    href: "/club-jerseys"
  };
}

function imageRevision(value = "") {
  return String(value || "").replace(/\D/g, "") || "product1";
}

function absoluteImageUrl(value, siteOrigin, revision) {
  if (!value || typeof value !== "string") return "";
  try {
    const url = new URL(value.trim(), `${siteOrigin}/`);
    if (url.protocol !== "https:") return "";
    if (url.origin === siteOrigin) url.searchParams.set("v", revision);
    return url.toString();
  } catch {
    return "";
  }
}

function descriptiveImageAlt(row, identity, season, side) {
  const details = [
    identity.player,
    identity.team_country,
    season,
    String(row.name || "").match(/\b(home|away|third|3rd|goalkeeper|training)\b/i)?.[1],
    "soccer jersey",
    `${side} view`
  ].filter(Boolean);
  return [...new Set(details.map(detail => String(detail).trim()))].join(" ");
}

function productImages(row, siteOrigin, identity, season) {
  const revision = imageRevision(row.updated_at);
  const photos = (Array.isArray(row.photos) ? row.photos : parseJson(row.photos, []))
    .map(photo => ({
      src: absoluteImageUrl(photo?.src, siteOrigin, revision),
      alt: String(photo?.alt || row.name || "Jersey").trim(),
      label: `${photo?.src || ""} ${photo?.alt || ""}`.toLowerCase()
    }))
    .filter(photo => photo.src);

  const front = photos.find(photo => /\bfront\b/.test(photo.label)) || photos[0] || null;
  const back = photos.find(photo => photo.src !== front?.src && /\bback\b/.test(photo.label))
    || photos.find(photo => photo.src !== front?.src)
    || null;

  return {
    front: front ? { ...front, alt: descriptiveImageAlt(row, identity, season, "front") } : null,
    back: back ? { ...back, alt: descriptiveImageAlt(row, identity, season, "back") } : null
  };
}

function marketplaceUrl(value, allowedHosts) {
  if (!value || typeof value !== "string") return "";
  try {
    const url = new URL(value.trim());
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    const allowed = allowedHosts.some(host => hostname === host || hostname.endsWith(`.${host}`));
    return url.protocol === "https:" && allowed ? url.toString() : "";
  } catch {
    return "";
  }
}

function selectedMetaPrice(row) {
  return [
    row.facebook_price,
    row.website_price,
    row.base_price
  ].map(numericPrice).find(value => value !== null) ?? null;
}

function synchronizedMarketplacePrices(row) {
  const savedDepop = numericPrice(row.depop_price);
  const savedEbay = numericPrice(row.ebay_price);
  const fallback = numericPrice(row.base_price);
  const depop = savedDepop ?? (savedEbay === null ? fallback : Math.max(0, savedEbay - 5));
  return {
    Depop: depop,
    eBay: savedEbay ?? (depop === null ? null : depop + 5)
  };
}

export function buildProductPageModel(row = {}, options = {}) {
  const id = String(row.id || "").trim();
  const title = String(row.name || "").trim();
  const siteOrigin = normalizeSiteOrigin(options.siteOrigin);
  if (!id || !title) return null;

  const rawSizes = Array.isArray(row.sizes)
    ? row.sizes
    : parseJson(row.sizes_json, row.sizes || {});
  const sizes = normalizeSizes(rawSizes, row.size, row.quantity);
  const quantity = totalQuantity(sizes, row.quantity);
  const availableSizes = SIZE_ORDER
    .filter(size => Number(sizes[size]) > 0)
    .map(size => ({ name: size, label: SIZE_LABELS[size] || size }));
  const available = quantity > 0;
  const identity = inferProductIdentity(title);
  const season = extractSeason(title);
  const competition = inferCompetition(title, row.category);
  const category = categoryDetails(row.category);
  const images = productImages(row, siteOrigin, identity, season);
  const links = parseJson(row.links, row.links || {});
  // With Shopify as the catalog, Depop prices are set on Depop itself, so the site
  // does not guess them from the website price (which may be on sale).
  const synchronizedPrices = options.catalogFromShopify ? {} : synchronizedMarketplacePrices(row);
  const marketplaces = MARKETPLACES.flatMap(marketplace => {
    const price = synchronizedPrices[marketplace.name] ?? null;
    const link = marketplaceUrl(links?.[marketplace.key], marketplace.hosts) || marketplace.defaultUrl || "";
    if (price === null && !link) return [];
    return [{
      name: marketplace.name,
      icon: marketplace.icon,
      price,
      priceDisplay: price === null ? "" : price.toFixed(2),
      link
    }];
  });
  const canonicalUrl = productLandingUrl(id, siteOrigin);
  const description = String(row.description || "").trim().slice(0, 1200) || buildJerseyDescription(row, {
    identity,
    availableSizes: availableSizes.map(size => size.name)
  });
  const metaPrice = selectedMetaPrice(row);
  const shopifyVariants = parseJson(row.shopify_variants_json, []);
  const mappedSizes = new Set((Array.isArray(shopifyVariants) ? shopifyVariants : [])
    .filter(variant => variant?.variant_id)
    .map(variant => String(variant.size || "")));
  // When Shopify is the catalog (SHOPIFY_CATALOG_SOURCE=shopify), the temporary
  // "Depop only" lock no longer applies to the Shopify checkout.
  const shopify = {
    available: Boolean(options.shopifyCheckoutEnabled && !PUBLIC_DEPOP_ONLY)
      || Boolean(options.shopifyCheckoutEnabled && options.catalogFromShopify),
    enabled: Boolean(options.shopifyCheckoutEnabled && !PUBLIC_DEPOP_ONLY && row.shopify_product_id)
      || Boolean(options.shopifyCheckoutEnabled && options.catalogFromShopify && row.shopify_product_id),
    price: row.website_price === null || row.website_price === undefined || String(row.website_price).trim() === ""
      ? Number(row.base_price ?? row.price ?? 0)
      : Number(row.website_price),
    sizes: availableSizes.filter(size => mappedSizes.has(size.name))
  };
  shopify.enabled = Boolean(shopify.enabled && shopify.price >= 0 && shopify.sizes.length);
  const compareAt = numericPrice(row.compare_at_price);
  shopify.compareAt = compareAt !== null && compareAt > shopify.price ? compareAt : null;

  return {
    id,
    title,
    shopifyCatalog: Boolean(options.catalogFromShopify),
    siteOrigin,
    canonicalUrl,
    description,
    category,
    identity: {
      player: identity.player || "Not specified",
      teamCountry: identity.team_country || "Not specified"
    },
    entityLinks: {
      player: seoPlayerName(identity.player) ? `/players/${slugifySeo(seoPlayerName(identity.player))}` : "",
      team: seoTeamName(identity.team_country) ? `/teams/${slugifySeo(seoTeamName(identity.team_country))}` : "",
      competition: competition ? `/competitions/${slugifySeo(competition)}` : ""
    },
    season,
    competition,
    available,
    stockCount: quantity,
    availabilityUrl: available
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock",
    sizes: availableSizes,
    images,
    marketplaces,
    metaPrice,
    metaPriceDisplay: metaPrice === null ? "" : metaPrice.toFixed(2),
    relatedProducts: Array.isArray(options.relatedProducts) ? options.relatedProducts : [],
    reviewSummary: options.reviewSummary || null,
    shopify
  };
}

function structuredProduct(model) {
  const offers = [
    ...(model.shopify?.enabled ? [{
      "@type": "Offer",
      name: "Website checkout",
      url: model.canonicalUrl,
      price: model.shopify.price.toFixed(2),
      priceCurrency: "USD",
      availability: model.availabilityUrl,
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: { "@type": "MonetaryAmount", value: US_SHIPPING_PRICE.toFixed(2), currency: "USD" },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" }
      },
      seller: { "@type": "Organization", name: "JerseysFrmJB", url: model.siteOrigin }
    }] : []),
    ...model.marketplaces.flatMap(marketplace => {
    if (marketplace.price === null || !marketplace.link) return [];
    return [{
      "@type": "Offer",
      name: `Buy on ${marketplace.name}`,
      url: marketplace.link,
      price: marketplace.priceDisplay,
      priceCurrency: "USD",
      availability: model.availabilityUrl,
      seller: {
        "@type": "Organization",
        name: "JerseysFrmJB",
        url: model.siteOrigin
      }
    }];
  })];

  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${model.canonicalUrl}#product`,
    url: model.canonicalUrl,
    sku: model.id,
    name: model.title,
    description: model.description,
    image: [
      model.images.front && {
        "@type": "ImageObject",
        contentUrl: model.images.front.src,
        name: model.images.front.alt,
        caption: model.images.front.alt,
        representativeOfPage: true
      },
      model.images.back && {
        "@type": "ImageObject",
        contentUrl: model.images.back.src,
        name: model.images.back.alt,
        caption: model.images.back.alt
      }
    ].filter(Boolean),
    category: model.category.label,
    size: model.sizes.map(size => size.name),
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "Player",
        value: model.identity.player
      },
      {
        "@type": "PropertyValue",
        name: "Team or country",
        value: model.identity.teamCountry
      },
      {
        "@type": "PropertyValue",
        name: "Available sizes",
        value: model.sizes.length
          ? model.sizes.map(size => size.label).join(", ")
          : "Sold out"
      }
    ]
  };
  if (offers.length) schema.offers = offers;
  if (model.reviewSummary?.count > 0 && Number(model.reviewSummary.rating) > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(model.reviewSummary.rating).toFixed(1),
      reviewCount: Number(model.reviewSummary.count)
    };
  }
  return schema;
}

// Shopify CDN photos: let phones download a smaller copy (the CDN resizes via ?width=).
function shopifyCdnSrcset(src) {
  let url;
  try { url = new URL(String(src)); } catch { return ""; }
  if (url.hostname !== "cdn.shopify.com") return "";
  const sized = width => { const copy = new URL(url); copy.searchParams.set("width", String(width)); return escapeHtml(copy.toString()); };
  return `<source srcset="${sized(480)} 480w, ${sized(900)} 900w, ${sized(1280)} 1280w" sizes="(max-width: 700px) 100vw, 560px">`;
}

function imageMarkup(image, label, loading = "lazy", index = 0) {
  if (!image) return "";
  const responsiveMatch = String(image.src).match(/^(.*\/assets\/inventory\/)([^/?#]+)\.(?:jpe?g|png)(?:[?#].*)?$/i);
  const revision = responsiveMatch && new URL(image.src).searchParams.get("v");
  const version = revision ? `?v=${encodeURIComponent(revision)}` : "";
  const responsive = responsiveMatch
    ? `<source type="image/webp" srcset="${escapeHtml(`${responsiveMatch[1]}responsive/${responsiveMatch[2]}-480.webp${version}`)} 480w, ${escapeHtml(`${responsiveMatch[1]}responsive/${responsiveMatch[2]}-900.webp${version}`)} 900w" sizes="(max-width: 700px) 100vw, 560px">`
    : shopifyCdnSrcset(image.src);
  return `
    <figure class="product-detail-photo">
      <button class="product-gallery-trigger" type="button" data-product-gallery-open data-gallery-index="${index}" aria-label="Open full-screen ${escapeHtml(label.toLowerCase())} photo">
        <picture>${responsive}<img src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt)}" title="${escapeHtml(image.alt)}" width="1280" height="1280" loading="${escapeHtml(loading)}" decoding="async"${loading === "eager" ? ' fetchpriority="high"' : ""}></picture>
        <span class="product-gallery-zoom" aria-hidden="true">Expand</span>
      </button>
      <figcaption>${escapeHtml(label)}</figcaption>
    </figure>`;
}

function breadcrumbSchema(model) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: model.siteOrigin
      },
      {
        "@type": "ListItem",
        position: 2,
        name: model.category.label,
        item: `${model.siteOrigin}${model.category.href}`
      },
      {
        "@type": "ListItem",
        position: 3,
        name: model.title,
        item: model.canonicalUrl
      }
    ]
  };
}

function productFaqs(model) {
  return [
    {
      question: `What sizes are available for the ${model.title}?`,
      answer: model.available
        ? `The currently available sizes are ${model.sizes.map(size => size.label).join(", ")}.`
        : "This jersey is currently sold out."
    },
    {
      question: "How should I choose a jersey size?",
      answer: "Use the JerseysFrmJB size guide and compare its measurements before choosing a size for checkout."
    },
    {
      question: "Where is checkout completed?",
      answer: model.shopifyCatalog
        ? "Add your size to the cart and continue to secure checkout. Payment and shipping details are entered securely on Shopify."
        : "Shopify checkout and eBay are temporarily unavailable. Purchase available jerseys through the linked Depop listing."
    }
  ];
}

function salePriceMarkup(shopify = {}) {
  const now = `$${escapeHtml(shopify.price.toFixed(2))}`;
  if (!shopify.compareAt) return now;
  const savings = (shopify.compareAt - shopify.price).toFixed(2).replace(/\.00$/, "");
  return `<s class="product-was-price" aria-label="Was $${escapeHtml(shopify.compareAt.toFixed(2))}">$${escapeHtml(shopify.compareAt.toFixed(2))}</s> ${now} <em class="product-save-badge">Save $${escapeHtml(savings)}</em>`;
}

function shopifyCheckoutMarkup(model) {
  if (!model.available || !model.shopify?.enabled) return "";
  return `
    <section class="shopify-checkout-card" id="website-checkout" data-shopify-product data-product-id="${escapeHtml(model.id)}" data-product-name="${escapeHtml(model.title)}" data-product-price="${escapeHtml(model.shopify.price.toFixed(2))}">
      <div class="product-section-heading"><span>Secure Shopify checkout</span><h2>${salePriceMarkup(model.shopify)}</h2></div>
      ${model.stockCount > 0 && model.stockCount <= 2 ? `<p class="stock-note">Only ${escapeHtml(model.stockCount)} left</p>` : ""}
      <p>Choose an available size, then add it to your website cart or buy it now.</p>
      <label><span>Size</span><select data-shopify-size required><option value="">Choose a size</option>${model.shopify.sizes.map(size => `<option value="${escapeHtml(size.name)}">${escapeHtml(size.label)}</option>`).join("")}</select></label>
      <div class="shopify-checkout-actions">
        <button type="button" data-shopify-add>Add to Cart</button>
        <button type="button" data-shopify-buy-now>Buy It Now</button>
      </div>
      <a class="checkout-trust-row" href="/#reviews"><span class="checkout-trust-stars" aria-hidden="true">★★★★★</span> 100+ five-star reviews · 300+ jerseys sold · Same or next day shipping</a>
      <small class="shopify-security-note">$${US_SHIPPING_PRICE} US shipping (USPS Ground Advantage). Payment and shipping details are handled securely by Shopify.</small>
      <p class="shopify-checkout-status" data-shopify-status role="status"></p>
    </section>`;
}

function faqSchema(faqs) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(faq => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer
      }
    }))
  };
}

function linkedFact(label, value, href) {
  const content = href
    ? `<a href="${escapeHtml(href)}">${escapeHtml(value)}</a>`
    : escapeHtml(value);
  return `<div><dt>${escapeHtml(label)}</dt><dd>${content}</dd></div>`;
}

function relatedProductsMarkup(products = []) {
  if (!products.length) return "";
  return `
    <section class="product-related" aria-labelledby="related-heading">
      <div class="product-section-heading"><span>Keep browsing</span><h2 id="related-heading">Related jerseys</h2></div>
      <div class="product-related-grid">
        ${products.map(product => {
          const prices = product.marketplaces
            .filter(marketplace => marketplace.price !== null)
            .map(marketplace => `${marketplace.name} $${marketplace.price.toFixed(2)}`)
            .join(" · ");
          return `
            <article>
              <a class="product-related-image" href="${escapeHtml(product.canonicalUrl)}"><img src="${escapeHtml(product.images.front.src)}" alt="${escapeHtml(product.images.front.alt)}" title="${escapeHtml(product.images.front.alt)}" width="1280" height="1280" loading="lazy" decoding="async"></a>
              <div><span>${escapeHtml(product.category.label)}</span><h3><a href="${escapeHtml(product.canonicalUrl)}">${escapeHtml(product.title)}</a></h3><a class="product-details-button" href="${escapeHtml(product.canonicalUrl)}" aria-label="View jersey details for ${escapeHtml(product.title)}">View Jersey Details <span aria-hidden="true">&rarr;</span></a>${prices ? `<p>${escapeHtml(prices)}</p>` : ""}</div>
            </article>`;
        }).join("")}
      </div>
    </section>`;
}

function marketplaceMarkup(model) {
  if (!model.available) {
    const expectedPrices = model.marketplaces.flatMap(marketplace => marketplace.price === null
      ? []
      : [`<span><b>${escapeHtml(marketplace.name)}</b> $${escapeHtml(marketplace.priceDisplay)}</span>`]
    ).join("");
    return `
      <section class="product-marketplaces product-request-card product-page-request" aria-labelledby="marketplace-heading">
        <div class="product-request-icon" aria-hidden="true">&#8635;</div>
        <div class="product-request-copy">
          <span class="product-request-eyebrow">Restock requests open</span>
          <strong id="marketplace-heading">Want this jersey?</strong>
          <p>Tell us the size you need and we will use your request to plan the next restock.</p>
        </div>
        ${expectedPrices ? `<div class="product-request-prices"><small>Expected marketplace price</small><div>${expectedPrices}</div></div>` : ""}
        <button type="button" data-open-help data-help-request-type="restock_request"><span>Request This Jersey</span><span aria-hidden="true">&rarr;</span></button>
      </section>`;
  }

  if (!model.marketplaces.length) {
    return `
      <section class="product-marketplaces" aria-labelledby="marketplace-heading">
        <div class="product-section-heading">
          <span>Marketplace checkout</span>
          <h2 id="marketplace-heading">Listings coming soon</h2>
        </div>
        <p class="product-marketplace-empty">No active Depop or eBay listing is linked yet.</p>
        <button class="product-marketplace-help" type="button" data-open-help data-help-request-type="jersey_request">Ask About This Jersey</button>
      </section>`;
  }

  return `
    <section class="product-marketplaces" aria-labelledby="marketplace-heading">
      <div class="product-section-heading">
        <span>Marketplace checkout</span>
        <h2 id="marketplace-heading">Available on</h2>
      </div>
      ${model.shopifyCatalog ? "" : '<p class="product-marketplace-primary-note">Shopify checkout and eBay are temporarily unavailable. Please purchase through Depop only for now.</p>'}
      <div class="product-marketplace-list">
        ${model.marketplaces.map(marketplace => {
          let action = "";
          if (!model.available) {
            action = '<span class="platform-buy-button disabled" aria-disabled="true">Sold Out</span>';
          } else if (marketplace.link) {
            action = `<a class="platform-buy-button product-marketplace-button" href="${escapeHtml(marketplace.link)}" target="_blank" rel="noopener" data-analytics-product-id="${escapeHtml(model.id)}" data-analytics-product-name="${escapeHtml(model.title)}" data-analytics-marketplace="${escapeHtml(marketplace.name)}">Buy on ${escapeHtml(marketplace.name)}</a>`;
          }
          return `
            <article class="product-marketplace-option">
              <div>
                <span class="product-marketplace-name"><b aria-hidden="true">${escapeHtml(marketplace.icon)}</b>${escapeHtml(marketplace.name)}</span>
                ${marketplace.priceDisplay
                  ? `<strong>$${escapeHtml(marketplace.priceDisplay)}</strong>`
                  : '<small>See marketplace for price</small>'}
              </div>
              ${action || '<span class="product-listing-unavailable">Listing link unavailable</span>'}
            </article>`;
        }).join("")}
      </div>
    </section>`;
}

function mobileActionMarkup(model) {
  if (!model.available) {
    return `
      <aside class="product-mobile-action-bar" aria-label="Restock this jersey">
        <div class="product-mobile-action-intro"><span>Currently sold out</span><strong>Want this jersey?</strong></div>
        <button class="product-mobile-request-button" type="button" data-open-help data-help-request-type="restock_request">Request a Restock</button>
      </aside>`;
  }

  const activeMarketplaces = model.marketplaces.filter(marketplace => marketplace.link);
  if (model.shopify?.enabled && !activeMarketplaces.length) {
    return `
      <aside class="product-mobile-action-bar product-mobile-shopify-bar" aria-label="Website checkout options">
        <div class="product-mobile-action-intro"><span>Secure Shopify checkout</span><strong>${salePriceMarkup(model.shopify)}</strong></div>
        <nav aria-label="Buy this jersey through the website">
          <a class="product-mobile-marketplace-button product-mobile-checkout-button" href="#website-checkout">Choose Size</a>
          <button class="product-mobile-marketplace-button product-mobile-cart-button" type="button" data-shopify-cart-open>Cart <b data-shopify-cart-count>0</b></button>
        </nav>
      </aside>`;
  }

  if (!activeMarketplaces.length) {
    return `
      <aside class="product-mobile-action-bar" aria-label="Ask about this jersey">
        <div class="product-mobile-action-intro"><span>Need help?</span><strong>Ask about this jersey</strong></div>
        <button class="product-mobile-request-button" type="button" data-open-help data-help-request-type="jersey_request">Send a Request</button>
      </aside>`;
  }

  return `
    <aside class="product-mobile-action-bar" aria-label="Marketplace purchase options">
      <div class="product-mobile-action-intro"><span>Depop is our primary marketplace</span><strong>${activeMarketplaces.length === 1 ? `Available on ${escapeHtml(activeMarketplaces[0].name)}` : "Choose a marketplace"}</strong></div>
      <nav aria-label="Buy this jersey">
        ${activeMarketplaces.map(marketplace => `<a class="platform-buy-button product-mobile-marketplace-button" href="${escapeHtml(marketplace.link)}" target="_blank" rel="noopener" data-analytics-product-id="${escapeHtml(model.id)}" data-analytics-product-name="${escapeHtml(model.title)}" data-analytics-marketplace="${escapeHtml(marketplace.name)}"><span>Buy on ${escapeHtml(marketplace.name)}</span>${marketplace.price === null ? "" : `<b>$${escapeHtml(marketplace.priceDisplay)}</b>`}</a>`).join("")}
      </nav>
      ${model.shopify?.enabled ? '<div class="product-mobile-secondary-checkout" aria-label="Website checkout options"><a class="product-mobile-marketplace-button product-mobile-checkout-button" href="#website-checkout">Choose Size</a><button class="product-mobile-marketplace-button product-mobile-cart-button" type="button" data-shopify-cart-open>Cart <b data-shopify-cart-count>0</b></button></div>' : ""}
    </aside>`;
}

function headerMarkup(model) {
  return `
  <header class="site-header">
    <button class="menu-toggle" type="button" aria-label="Open menu" aria-expanded="false">&#9776;</button>
    <a class="site-name" href="/">Jerseysfrmjb</a>
    <nav class="desktop-nav">
      <a href="/">Home</a>
      <a class="active" href="/shop-all">Shop All</a>
      <a href="/worldcup-jerseys">World Cup Jerseys</a>
      <a href="/retro-jerseys">Retro Jerseys</a>
      <a href="/club-jerseys">Club Jerseys</a>
      <a href="/kids-kits">Kids Kits</a>
      <a href="/size-guide">Size Guide</a>
      <a href="/#contact-form">Contact</a>
    </nav>
    ${model?.shopify?.available ? '<button class="site-cart-button" type="button" data-shopify-cart-open aria-label="Open shopping cart">Cart <span data-shopify-cart-count>0</span></button>' : ""}
  </header>
  ${model?.shopifyCatalog ? (model?.shopify?.available ? '<section class="site-checkout-banner" aria-label="Website checkout available"><div><span aria-hidden="true">&#10003;</span><p><strong>Secure Shopify checkout is live</strong><small>Only available sizes are shown. Fast payment and shipping available.</small></p></div><button type="button" data-shopify-cart-open>View Cart <span data-shopify-cart-count>0</span></button></section>' : "") : `<aside class="site-status-banner" role="status" aria-label="Temporary purchase update">
    <strong>Temporary purchase update</strong>
    <span>Shopify checkout and eBay are unavailable right now. Please purchase through Depop only.</span>
    <a href="https://www.depop.com/jerseysfrmjb/" target="_blank" rel="noopener">Shop on Depop <span aria-hidden="true">&nearr;</span></a>
  </aside>`}
  <aside class="drawer" aria-hidden="true">
    <button class="drawer-close" type="button" aria-label="Close menu">&times;</button>
    <a href="/">Home</a>
    <a class="active" href="/shop-all">Shop All</a>
    <a href="/worldcup-jerseys">World Cup Jerseys</a>
    <a href="/retro-jerseys">Retro Jerseys</a>
      <a href="/club-jerseys">Club Jerseys</a>
      <a href="/kids-kits">Kids Kits</a>
    <a href="/size-guide">Size Guide</a>
    <a href="/#contact-form">Contact</a>
  </aside>
  <div class="drawer-backdrop"></div>`;
}

function footerMarkup() {
  return `
  <footer class="site-footer">
    <div class="footer-shell">
      <div class="footer-brand">
        <img src="/assets/jerseysfrmjb-logo.jpg" alt="JerseysFrmJB logo" width="120" height="120" loading="lazy" decoding="async">
        <a class="footer-main" href="/">JerseysFrmJB</a>
        <p>300+ Jerseys Sold</p>
        <p>Based in Maryland</p>
      </div>
      <nav class="footer-links" aria-label="Footer navigation">
        <section>
          <h3>Shop</h3>
          <a href="/shop-all">Shop All</a>
          <a href="/worldcup-jerseys">World Cup Jerseys</a>
          <a href="/club-jerseys">Club Jerseys</a>
          <a href="/retro-jerseys">Retro Jerseys</a>
          <a href="/kids-kits">Kids Kits</a>
        </section>
        <section>
          <h3>Help</h3>
          <a href="/size-guide">Size Guide</a>
          <a href="/privacy">Privacy</a>
          <a href="https://www.instagram.com/jerseysfrmjb/" target="_blank" rel="noopener">Message on Instagram</a>
          <button class="footer-help-link" type="button" data-open-help>Jersey Requests</button>
        </section>
        <section>
          <h3>Marketplaces</h3>
          <a href="https://www.depop.com/jerseysfrmjb/" target="_blank" rel="noopener"><i class="brand-icon depop-icon">d</i>Depop</a>
          <a href="https://www.instagram.com/jerseysfrmjb/" target="_blank" rel="noopener"><i class="brand-icon instagram-icon">&#9678;</i>Instagram</a>
        </section>
      </nav>
    </div>
  </footer>`;
}

export function renderProductPage(model) {
  if (!model) return "";
  const schema = structuredProduct(model);
  const breadcrumbs = breadcrumbSchema(model);
  const faqs = productFaqs(model);
  const ogPrice = model.shopify?.enabled
    ? model.shopify.price.toFixed(2)
    : model.marketplaces.find(marketplace => marketplace.price !== null)?.priceDisplay || "";
  const stockMarkup = model.sizes.map(size => `
      <li>
        <strong>${escapeHtml(size.label)}</strong>
      </li>`).join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(model.title)} | JerseysFrmJB</title>
  <meta name="description" content="${escapeHtml(model.description)}">
  <meta name="robots" content="index,follow,max-image-preview:large">
  <link rel="canonical" href="${escapeHtml(model.canonicalUrl)}">
  <link rel="icon" href="/assets/jerseysfrmjb-logo.jpg" type="image/jpeg">
  <link rel="apple-touch-icon" href="/assets/jerseysfrmjb-logo.jpg">
  <meta property="og:type" content="product">
  <meta property="og:site_name" content="JerseysFrmJB">
  <meta property="og:title" content="${escapeHtml(model.title)}">
  <meta property="og:description" content="${escapeHtml(model.description)}">
  <meta property="og:url" content="${escapeHtml(model.canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(model.images.front?.src || `${model.siteOrigin}/assets/jerseysfrmjb-logo.jpg`)}">
  <meta property="og:image:alt" content="${escapeHtml(model.images.front?.alt || model.title)}">
  ${model.images.back ? `<meta property="og:image" content="${escapeHtml(model.images.back.src)}">` : ""}
  <meta property="product:availability" content="${model.available ? "in stock" : "out of stock"}">
  ${ogPrice ? `<meta property="product:price:amount" content="${escapeHtml(ogPrice)}"><meta property="product:price:currency" content="USD">` : ""}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(model.title)}">
  <meta name="twitter:description" content="${escapeHtml(model.description)}">
  <meta name="twitter:image" content="${escapeHtml(model.images.front?.src || `${model.siteOrigin}/assets/jerseysfrmjb-logo.jpg`)}">
  <meta name="twitter:image:alt" content="${escapeHtml(model.images.front?.alt || model.title)}">
  <script type="application/ld+json">${jsonForHtml(schema)}</script>
  <script type="application/ld+json">${jsonForHtml(breadcrumbs)}</script>
  <script type="application/ld+json">${jsonForHtml(faqSchema(faqs))}</script>
  <link rel="preconnect" href="https://cdn.shopify.com">
  <link rel="stylesheet" href="/styles.css?v=holiday-5">
  <link rel="stylesheet" href="/design-preview.css?v=mobile-grid-2">
  <script src="/meta-pixel.js?v=1" defer></script>
  <script src="/analytics.js?v=conversion-funnel-1" defer></script>
  <script src="/storefront.js?v=holiday-5" defer></script>
  ${model.shopify?.available ? '<script src="/shopify-cart.js?v=holiday-5" defer></script>' : ""}
</head>
<body class="product-page-body has-mobile-product-actions">
  ${holidayBannerMarkup()}
  ${headerMarkup(model)}
  <main class="product-page-main">
    <nav class="product-breadcrumbs" aria-label="Breadcrumb">
      <a href="/">Home</a>
      <span aria-hidden="true">/</span>
      <a href="${escapeHtml(model.category.href)}">${escapeHtml(model.category.label)}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">${escapeHtml(model.title)}</span>
    </nav>
    <article class="product-landing-card">
      <section class="product-detail-gallery" data-product-gallery aria-label="${escapeHtml(model.title)} photos">
        ${imageMarkup(model.images.front, "Front", "eager", 0)}
        ${imageMarkup(model.images.back, "Back", "lazy", 1)}
      </section>
      <section
        class="product-detail-copy"
        data-meta-product="true"
        data-product-id="${escapeHtml(model.id)}"
        data-product-name="${escapeHtml(model.title)}"
        data-product-value="${escapeHtml(model.metaPriceDisplay)}"
        data-product-category="${escapeHtml(model.category.label)}"
        data-product-availability="${model.available ? "in stock" : "out of stock"}"
        data-product-sizes="${escapeHtml(model.sizes.map(size => size.label).join("|"))}"
      >
        <button class="favorite-toggle product-page-favorite" type="button" data-favorite-product="${escapeHtml(model.id)}" aria-label="Save ${escapeHtml(model.title)}" aria-pressed="false"><span aria-hidden="true">&#9825;</span><small>Save</small></button>
        <div class="product-detail-labels">
          <span>${escapeHtml(model.category.label)}</span>
        </div>
        <h1>${escapeHtml(model.title)}</h1>
        <p class="product-detail-description">${escapeHtml(model.description)}</p>
        ${model.reviewSummary?.count > 0 ? `<p class="product-rating-summary" aria-label="${escapeHtml(`${Number(model.reviewSummary.rating).toFixed(1)} out of 5 from ${model.reviewSummary.count} approved reviews`)}"><span aria-hidden="true">★★★★★</span> ${escapeHtml(Number(model.reviewSummary.rating).toFixed(1))} · ${escapeHtml(model.reviewSummary.count)} approved ${model.reviewSummary.count === 1 ? "review" : "reviews"}</p>` : `<a class="product-rating-summary store-rating-summary" href="/#reviews" aria-label="100+ five-star reviews from buyers on eBay and Depop"><span aria-hidden="true">★★★★★</span> 100+ five-star reviews from eBay &amp; Depop</a>`}
        <dl class="product-facts">
          ${linkedFact("Player", model.identity.player, model.entityLinks.player)}
          ${linkedFact("Team / country", model.identity.teamCountry, model.entityLinks.team)}
          ${model.competition ? linkedFact("Competition", model.competition, model.entityLinks.competition) : ""}
          ${linkedFact("Category", model.category.label, model.category.href)}
        </dl>
        <section class="product-stock" aria-labelledby="stock-heading">
          <div class="product-section-heading">
            <span>Availability</span>
            <h2 id="stock-heading">${model.available ? "Available sizes:" : "Sold out"}</h2>
          </div>
          ${model.available ? `<ul>${stockMarkup}</ul>` : ""}
        </section>
        ${marketplaceMarkup(model)}
        ${shopifyCheckoutMarkup(model)}
        ${model.available && model.marketplaces.length && !model.shopifyCatalog ? '<p class="product-checkout-note">Shopify checkout and eBay are temporarily unavailable. Purchases are completed through Depop only.</p>' : ""}
      </section>
    </article>
    <section class="product-page-support">
      <div>
        <span>Questions or requests?</span>
        <h2>Get sizing help or request this jersey.</h2>
      </div>
      <div class="product-page-support-actions">
        <a href="/size-guide">Open Size Guide</a>
        <button type="button" data-open-help data-help-request-type="${model.available ? "jersey_request" : "restock_request"}">${model.available ? "Request This Jersey" : "Request a Restock"}</button>
      </div>
    </section>
    ${relatedProductsMarkup(model.relatedProducts)}
    <section class="seo-faq product-faq" aria-labelledby="product-faq-heading">
      <span>Jersey guide</span>
      <h2 id="product-faq-heading">Questions about this jersey</h2>
      ${faqs.map(faq => `<details><summary>${escapeHtml(faq.question)}</summary><p>${escapeHtml(faq.answer)}</p></details>`).join("")}
    </section>
  </main>
  ${mobileActionMarkup(model)}
  ${footerMarkup()}
  ${model.shopify?.available ? '<aside class="shopify-cart-drawer" data-shopify-cart-drawer role="dialog" aria-modal="true" aria-label="Shopping cart" aria-hidden="true"><div class="shopify-cart-head"><div><span>Website cart</span><h2>Your jerseys</h2></div><button type="button" data-shopify-cart-close aria-label="Close cart">&times;</button></div><div data-shopify-cart-lines><p>Your cart is empty.</p></div><div class="shopify-cart-footer" data-shopify-cart-footer hidden><p><span>Subtotal</span><strong data-shopify-cart-subtotal>$0.00</strong></p><button type="button" data-shopify-checkout>Continue to Secure Checkout</button><small>Payment and shipping details are entered securely on Shopify.</small></div></aside><button class="shopify-cart-backdrop" type="button" data-shopify-cart-close aria-label="Close cart" hidden></button>' : ""}
</body>
</html>`;
}

export function renderProductNotFound(siteOrigin = DEFAULT_SITE_ORIGIN) {
  const origin = normalizeSiteOrigin(siteOrigin);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Jersey Not Found | JerseysFrmJB</title>
  <meta name="description" content="This jersey could not be found in the current JerseysFrmJB inventory.">
  <meta name="robots" content="noindex,follow">
  <link rel="canonical" href="${escapeHtml(`${origin}/shop-all`)}">
  <link rel="stylesheet" href="/styles.css?v=holiday-5">
  <link rel="stylesheet" href="/design-preview.css?v=mobile-grid-2">
  <script src="/meta-pixel.js?v=1" defer></script>
  <script src="/analytics.js?v=conversion-funnel-1" defer></script>
  <script src="/storefront.js?v=holiday-5" defer></script>
</head>
<body class="product-page-body">
  ${headerMarkup()}
  <main class="product-page-main">
    <section class="product-not-found">
      <span>Inventory update</span>
      <h1>That jersey is not available here.</h1>
      <p>It may have been removed or its link may have changed.</p>
      <a href="/shop-all">Browse Current Jerseys</a>
    </section>
  </main>
  ${footerMarkup()}
</body>
</html>`;
}
