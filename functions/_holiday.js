// Server-rendered holiday banner, so it is in the page from the first paint
// (no layout shift). Keep the schedule in sync with holidayBannerMessage() in
// storefront.js, which wires the close button and covers static pages.
function easternDayNumber(now) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(now);
  const get = type => Number(parts.find(part => part.type === type)?.value || 0);
  return get("year") * 10000 + get("month") * 100 + get("day");
}

export function holidayBannerMessage(now = new Date()) {
  const day = easternDayNumber(now);
  if (day <= 20261217) return { theme: "christmas", icon: "&#127876;", title: "Christmas delivery", chip: "Order by Thu, Dec 17", body: "to make sure your jersey arrives before Christmas.", cta: "Shop now" };
  if (day === 20261218) return { theme: "christmas", icon: "&#127876;", title: "Last call for Christmas", chip: "Order today", body: "Farther addresses may not arrive by the 25th.", cta: "Shop now" };
  if (day <= 20261226) return { theme: "christmas", icon: "&#127876;", title: "Merry Christmas from JB", chip: "Still shipping fast", body: "Treat yourself or grab a late gift.", cta: "Shop now" };
  if (day <= 20270104) return { theme: "new-year", icon: "&#127878;", title: "New year, new kit", chip: "Fresh drops for 2027", body: "Start the year in a new jersey.", cta: "Shop new drops" };
  return null;
}

export function holidayBannerMarkup(now = new Date()) {
  const message = holidayBannerMessage(now);
  if (!message) return "";
  return `<div class="holiday-banner holiday-banner-${message.theme}" role="region" aria-label="${message.title}" data-holiday-theme="${message.theme}"><div class="holiday-banner-inner"><span class="holiday-banner-icon" aria-hidden="true">${message.icon}</span><p><strong>${message.title}</strong><span class="holiday-banner-chip">${message.chip}</span><span class="holiday-banner-body">${message.body}</span></p><a class="holiday-banner-cta" href="/shop-all?stock=available#inventory">${message.cta} <span aria-hidden="true">&rarr;</span></a><button class="holiday-banner-close" type="button" aria-label="Close banner">&times;</button></div></div>`;
}
