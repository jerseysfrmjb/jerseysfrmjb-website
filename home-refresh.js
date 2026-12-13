/* Homepage refresh (Dec 2026): hero showcase, New Arrivals row and a one-time
   "we've updated" note for returning visitors. Runs after storefront.js and
   reuses its helpers (fetchAllInventory, isAvailable, escapeHtml, ...). */
(function (window, document) {
  const NOTE_KEY = "jfb_refresh_note_2026_12";
  const NEW_LIMIT = 12;

  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
  }

  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch { /* private mode */ }
  }

  function shopifySized(src = "", width = 600) {
    const value = String(src || "");
    if (!/^https:\/\/cdn\.shopify\.com\//i.test(value)) return value;
    return `${value}${value.includes("?") ? "&" : "?"}width=${width}`;
  }

  // "Lionel Messi 10 | Argentina 2026 World Cup Home Jersey/Kit Fan Version (Medium)"
  // -> { player: "Lionel Messi 10", title: "Argentina 2026 World Cup Home" }
  function splitName(name = "") {
    const clean = value => String(value || "")
      .replace(/\((?:small|medium|large|x+l|\d?xl|size[^)]*)\)/gi, "")
      .replace(/\bjersey\s*\/\s*kit\b|\bjersey\b|\bkit\b/gi, "")
      .replace(/\bfan version\b/gi, "")
      .replace(/\s{2,}/g, " ")
      .replace(/[\s|,-]+$/g, "")
      .trim();
    const parts = String(name).split("|");
    if (parts.length > 1) return { player: clean(parts[0]), title: clean(parts.slice(1).join(" ")) || clean(parts[0]) };
    return { player: "", title: clean(name) || String(name) };
  }

  function priceLabel(item) {
    const price = typeof websiteCheckoutPrice === "function" ? websiteCheckoutPrice(item) : Number(item.price);
    if (!(Number.isFinite(price) && price > 0)) return "";
    const now = escapeHtml(`$${formatPriceValue(price)}`);
    const was = Number(item.compare_at_price);
    return Number.isFinite(was) && was > price
      ? `<s class="was-price">${escapeHtml(`$${formatPriceValue(was)}`)}</s> ${now}`
      : now;
  }

  function newestFirst(items) {
    return [...items].sort((a, b) =>
      String(b.date_added || "").localeCompare(String(a.date_added || "")) ||
      Number(a.sort_order || 0) - Number(b.sort_order || 0));
  }

  function arrivalCard(item) {
    const { player, title } = splitName(item.name);
    const front = item.photos?.[0]?.src || "";
    const back = item.photos?.[1]?.src || "";
    const url = productDetailsUrl(item.id);
    const price = priceLabel(item);
    const size = displaySize(item);
    const alt = productPhotoAlt(item, item.photos?.[0] || {}, 0);
    return `
      <article class="na-card" ${metaProductAttributes(item, true)} data-stock="available">
        <a class="na-media" href="${escapeHtml(url)}" tabindex="-1" aria-hidden="true">
          <img src="${escapeHtml(shopifySized(front, 600))}" alt="" width="600" height="600" loading="lazy" decoding="async">
          ${back ? `<img class="na-alt" src="${escapeHtml(shopifySized(back, 600))}" alt="" width="600" height="600" loading="lazy" decoding="async">` : ""}
          <span class="na-badge">New</span>
        </a>
        <div class="na-body">
          <span class="na-cat">${escapeHtml(categoryLabel(item.category))}</span>
          <h3><a href="${escapeHtml(url)}" title="${escapeHtml(item.name)}">${player ? `<small>${escapeHtml(player)}</small>` : ""}${escapeHtml(title)}</a></h3>
          <div class="na-row">
            ${price ? `<span class="na-price">${price}</span>` : ""}
            ${size ? `<span class="na-size">Size ${escapeHtml(size)}</span>` : ""}
          </div>
          <a class="na-buy" href="${escapeHtml(url)}" aria-label="Shop ${escapeHtml(alt.replace(/ soccer jersey front view$/, ""))}">Shop now <span aria-hidden="true">&rarr;</span></a>
        </div>
      </article>`;
  }

  function renderNewArrivals(items) {
    const section = document.querySelector("[data-new-arrivals]");
    const track = section?.querySelector("[data-na-track]");
    if (!section || !track) return;
    const available = items.filter(isAvailable);
    let picks = newestFirst(available.filter(item => item.new_arrival)).slice(0, NEW_LIMIT);
    if (!picks.length) {
      // Nothing added in the last two weeks: still show the latest available jerseys.
      picks = newestFirst(available).slice(0, NEW_LIMIT);
      const kicker = section.querySelector("[data-na-kicker]");
      if (kicker) kicker.textContent = "Fresh picks";
      const heading = section.querySelector("h2");
      if (heading) heading.textContent = "Latest Jerseys";
    }
    if (!picks.length) {
      section.hidden = true;
      return;
    }
    picks.forEach(item => STOREFRONT_PRODUCTS.set(String(item.id), item));
    track.innerHTML = picks.map(arrivalCard).join("");
    window.JerseysMetaPixel?.observeProducts?.(track);
    window.JerseysAnalytics?.observeProducts?.(track);

    const step = () => Math.max(260, track.clientWidth * 0.8);
    const prev = section.querySelector("[data-na-prev]");
    const next = section.querySelector("[data-na-next]");
    const sync = () => {
      const max = track.scrollWidth - track.clientWidth - 4;
      if (prev) prev.disabled = track.scrollLeft <= 4;
      if (next) next.disabled = track.scrollLeft >= max;
    };
    prev?.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
    next?.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
    track.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    sync();
  }

  function renderShowcase(items) {
    const showcase = document.querySelector("[data-hero-showcase]");
    if (!showcase) return;
    const available = newestFirst(items.filter(item => isAvailable(item) && item.photos?.[0]?.src));
    const picks = [];
    for (const category of ["world", "club", "retro"]) {
      const match = available.find(item => item.category === category);
      if (match) picks.push(match);
    }
    for (const item of available) {
      if (picks.length >= 3) break;
      if (!picks.includes(item)) picks.push(item);
    }
    if (picks.length < 3) return;
    showcase.innerHTML = picks.map((item, index) => {
      const { title } = splitName(item.name);
      const price = priceLabel(item);
      return `
        <a class="showcase-card showcase-card-${index + 1}" href="${escapeHtml(productDetailsUrl(item.id))}" aria-label="${escapeHtml(item.name)}">
          <img src="${escapeHtml(shopifySized(item.photos[0].src, 700))}" alt="" width="700" height="700" ${index === 1 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
          <span class="showcase-tag"><strong>${escapeHtml(title)}</strong>${price ? `<em>${price}</em>` : ""}</span>
        </a>`;
    }).join("");
    showcase.closest(".home-hero")?.classList.add("has-showcase");
  }

  function applyLiveCopy() {
    const eyebrow = document.querySelector("[data-hero-eyebrow]");
    if (eyebrow) eyebrow.textContent = "Checkout now live • Buy direct on the site";
    document.querySelector(".refresh-eyebrow")?.classList.add("is-live");
    const trust = document.querySelector("[data-trust-checkout]");
    if (trust) trust.textContent = "Cards & Shop Pay via Shopify";
  }

  function showUpdateNote() {
    if (storageGet(NOTE_KEY)) return;
    // First-time visitors never saw the old site, so they skip the note.
    if (!window.jfbReturningVisitor) {
      storageSet(NOTE_KEY, "new-visitor");
      return;
    }
    const live = window.jfbCheckoutLive === true;
    const note = document.createElement("aside");
    note.className = "refresh-note";
    note.setAttribute("role", "status");
    note.setAttribute("aria-label", "Site update");
    note.innerHTML = `
      <span class="refresh-note-icon" aria-hidden="true">&#10024;</span>
      <div>
        <strong>We've had a glow-up!</strong>
        <p>${live
          ? "New look, new arrivals, and you can now buy jerseys right here on the site."
          : "New look and new arrivals. Have a look around."}</p>
        <a href="#new-arrivals" data-refresh-note-go>See what's new <span aria-hidden="true">&rarr;</span></a>
      </div>
      <button type="button" class="refresh-note-close" aria-label="Dismiss update note">&times;</button>`;
    const close = () => {
      storageSet(NOTE_KEY, "seen");
      note.classList.remove("is-visible");
      window.setTimeout(() => note.remove(), 400);
    };
    note.querySelector(".refresh-note-close").addEventListener("click", close);
    note.querySelector("[data-refresh-note-go]").addEventListener("click", close);
    document.body.appendChild(note);
    window.requestAnimationFrame(() => note.classList.add("is-visible"));
    window.setTimeout(close, 14000);
  }

  function initReveal() {
    const targets = document.querySelectorAll(".category-section, .featured-section, .reviews-section, .customer-photo-section, .buy-contact-section");
    if (!("IntersectionObserver" in window) || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    targets.forEach(target => {
      if (target.getBoundingClientRect().top < window.innerHeight) return;
      target.classList.add("reveal-ready");
      observer.observe(target);
    });
  }

  async function init() {
    if (!document.querySelector(".refresh-hero")) return;
    if (window.jfbCheckoutLive) applyLiveCopy();
    document.addEventListener("jfb:checkout-live", applyLiveCopy);
    // Backup in case an older cached shopify-cart.js never sends the event.
    window.setTimeout(() => { if (window.jfbCheckoutLive) applyLiveCopy(); }, 2500);
    initReveal();
    window.setTimeout(showUpdateNote, 2200);
    if (typeof isAvailable !== "function" || typeof escapeHtml !== "function") return;
    // fetchAllInventory comes from the new storefront.js; fall back if an old copy is cached.
    const data = typeof fetchAllInventory === "function"
      ? await fetchAllInventory()
      : await fetch("/api/inventory", { cache: "no-store", headers: { Accept: "application/json" } })
        .then(response => (response.ok ? response.json() : {}))
        .catch(() => ({}));
    const items = data?.items || [];
    renderShowcase(items);
    renderNewArrivals(items);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(window, document);
