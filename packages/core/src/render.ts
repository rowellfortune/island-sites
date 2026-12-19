import { REGIONS, toInternationalPhone, type Locale } from "./regions";
import type { SiteSpec, Copy } from "./spec";

/** Escape text for safe HTML insertion. Every model-written string goes through this. */
export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Short "chat with us" strings the AI does not need to write. */
const UI: Record<Locale, { whatsapp: string; email: string; rights: string }> = {
  en: { whatsapp: "Chat on WhatsApp", email: "Email us", rights: "All rights reserved." },
  nl: { whatsapp: "Chat via WhatsApp", email: "Mail ons", rights: "Alle rechten voorbehouden." },
};

/** Render one locale of a site to a single self-contained HTML file. */
export function renderPage(spec: SiteSpec, locale: Locale): string {
  const c: Copy = spec.copy[locale]!;
  const t = spec.theme;
  const region = REGIONS[spec.region];
  const phone = toInternationalPhone(region.dialCode, spec.contact.whatsapp);
  const wa = `https://wa.me/${phone}?text=${encodeURIComponent(c.ctaLabel)}`;
  const base = locale === "en" ? "/" : `/${locale}/`;
  const heading = t.headingFont === "serif" ? "Georgia, 'Times New Roman', serif" : "system-ui, sans-serif";

  // Language switcher only appears when the site has more than one locale.
  const switcher =
    spec.locales.length > 1
      ? spec.locales
          .map((l) => `<a href="${l === "en" ? "/" : `/${l}/`}"${l === locale ? ' aria-current="true"' : ""}>${l.toUpperCase()}</a>`)
          .join(" · ")
      : "";

  const services = c.services
    .map((s) => `<article><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></article>`)
    .join("");

  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(c.metaTitle)}</title>
<meta name="description" content="${esc(c.metaDescription)}">
<link rel="canonical" href="${base}">
<style>
:root{--p:${t.primary};--a:${t.accent};--bg:${t.background};--tx:${t.text}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:17px/1.6 system-ui,sans-serif}
h1,h2,h3{font-family:${heading};line-height:1.2}
.wrap{max-width:1000px;margin:0 auto;padding:0 20px}
header{background:var(--p);color:#fff}header .wrap{display:flex;justify-content:space-between;align-items:center;padding:16px 20px}
header a{color:#fff;text-decoration:none;margin-left:8px}
.hero{background:var(--p);color:#fff;padding:72px 0}.hero h1{font-size:clamp(2rem,5vw,3.2rem);margin:0 0 12px}
.btn{display:inline-block;background:var(--a);color:#fff;padding:14px 26px;border-radius:8px;text-decoration:none;font-weight:600}
section{padding:56px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:20px}
article{background:#fff;padding:22px;border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
footer{padding:28px 0;font-size:14px;opacity:.75}
</style>
</head>
<body>
<header><div class="wrap"><strong>${esc(spec.businessName)}</strong><nav>${switcher}</nav></div></header>
<main>
<div class="hero"><div class="wrap"><h1>${esc(c.heroHeading)}</h1><p>${esc(c.heroSub)}</p>
<a class="btn" href="${wa}" rel="noopener">${esc(c.ctaLabel)}</a></div></div>
<section><div class="wrap"><h2>${esc(c.aboutHeading)}</h2><p>${esc(c.aboutBody)}</p></div></section>
<section><div class="wrap"><h2>${esc(c.servicesHeading)}</h2><div class="grid">${services}</div></div></section>
<section><div class="wrap"><h2>${esc(c.contactHeading)}</h2><p>${esc(c.contactBody)}</p>
<p><a class="btn" href="${wa}" rel="noopener">${UI[locale].whatsapp}</a>
${spec.contact.email ? ` <a href="mailto:${esc(spec.contact.email)}">${UI[locale].email}</a>` : ""}</p>
${spec.contact.address ? `<p>${esc(spec.contact.address)}</p>` : ""}</div></section>
</main>
<footer><div class="wrap">© ${new Date().getFullYear()} ${esc(spec.businessName)}. ${UI[locale].rights}</div></footer>
</body>
</html>`;
}

/**
 * Render every locale to the S3 keys it should be published at.
 * English lives at the root, other locales under /<locale>/.
 */
export function renderSite(spec: SiteSpec): { key: string; body: string }[] {
  return spec.locales.map((l) => ({
    key: `${spec.slug}/${l === "en" ? "" : `${l}/`}index.html`,
    body: renderPage(spec, l),
  }));
}
