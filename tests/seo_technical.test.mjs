// TICKET — SEO TECNICO + GOOGLE + AI SEARCH VOLANTINIPRO — FASE 12.
// File statici (robots.txt/sitemap.xml/index.html) letti come sorgente e
// verificati con regex/parsing minimo; SeoMeta.jsx verificato sia per
// contenuto sorgente (regex) sia semanticamente (import diretto dei dati
// FAQ/servizi da cui deriva il JSON-LD, per garantire coerenza col testo
// realmente visibile in home).
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { faqs } from "../src/components/home/FAQSection.jsx";
import { services } from "../src/components/home/ServicesSection.jsx";
import { getPageJsonLd, organizationJsonLd } from "../src/lib/seo/structuredData.js";

const root = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

// ── robots.txt ──────────────────────────────────────────────────────────
test("robots.txt: dominio di produzione (mai localhost), Allow generale, Disallow sulle route private, riferimento sitemap", () => {
  const src = read("public/robots.txt");
  assert.doesNotMatch(src, /localhost/i);
  assert.match(src, /User-agent:\s*\*/);
  assert.match(src, /Allow:\s*\//);
  for (const priv of ["/admin", "/dashboard", "/customer/", "/campagna/", "/supplier", "/login", "/auth/"]) {
    assert.match(src, new RegExp(`Disallow:\\s*${priv.replace(/\//g, "\\/")}`), `robots.txt deve bloccare ${priv}`);
  }
  assert.match(src, /Sitemap:\s*https:\/\/www\.volantinipro\.it\/sitemap\.xml/);
});

// ── sitemap.xml ─────────────────────────────────────────────────────────
test("sitemap.xml: dominio di produzione, solo URL pubbliche, nessuna route privata/gated/inesistente", () => {
  const src = read("public/sitemap.xml");
  assert.doesNotMatch(src, /localhost/i);
  assert.match(src, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const locs = [...src.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 5, "la sitemap deve contenere le pagine pubbliche principali");
  for (const loc of locs) {
    assert.match(loc, /^https:\/\/www\.volantinipro\.it\//, `URL non assoluta/https/dominio corretto: ${loc}`);
    assert.doesNotMatch(loc, /\/(admin|dashboard|customer|campagna|supplier|login|auth)(\/|$)/, `URL privata/gated nella sitemap: ${loc}`);
  }
  assert.ok(locs.includes("https://www.volantinipro.it/"), "manca la homepage");
  assert.ok(locs.includes("https://www.volantinipro.it/preventivo"), "manca /preventivo (pagina pubblica reale)");
});

// ── index.html (payload statico, non dipendente da JS) ─────────────────
test("index.html: title/description/canonical/OG/Twitter/JSON-LD statici presenti, coerenti con la homepage", () => {
  const src = read("index.html");
  assert.match(src, /<html lang="it">/);
  assert.match(src, /<title>Distribuzione volantini Milano e Lombardia \| VolantiniPro<\/title>/);
  assert.match(src, /<meta name="description" content="Distribuzione volantini a Milano e in Lombardia: prezzi chiari da €120, dati ISTAT reali e tracciamento GPS opzionale. Calcola il preventivo online e scarica il PDF\." \/>/);
  assert.match(src, /<link rel="canonical" href="https:\/\/www\.volantinipro\.it\/" \/>/);
  assert.match(src, /<meta property="og:title" content="Distribuzione volantini Milano e Lombardia \| VolantiniPro" \/>/);
  assert.match(src, /<meta property="og:description"/);
  assert.match(src, /<meta property="og:url" content="https:\/\/www\.volantinipro\.it\/" \/>/);
  assert.match(src, /<meta name="twitter:card" content="summary_large_image" \/>/);
  assert.match(src, /<meta property="og:image" content="https:\/\/www\.volantinipro\.it\/og-default\.png" \/>/);
  assert.match(src, /<meta property="og:image:width" content="1200" \/>/);
  assert.match(src, /<meta property="og:image:height" content="630" \/>/);
  assert.match(src, /<meta name="twitter:image" content="https:\/\/www\.volantinipro\.it\/og-default\.png" \/>/);
  const png = fs.readFileSync(path.join(root, "public/og-default.png"));
  assert.equal(png.readUInt32BE(16), 1200, "og-default.png larghezza");
  assert.equal(png.readUInt32BE(20), 630, "og-default.png altezza");
  assert.match(src, /<link rel="manifest" href="\/manifest\.webmanifest" \/>/);
  const jsonLdBlocks = [...src.matchAll(/<script type="application\/ld\+json"[^>]*>\s*([\s\S]*?)\s*<\/script>/g)].map((m) => JSON.parse(m[1]));
  assert.ok(jsonLdBlocks.some((b) => b["@type"] === "Organization" && b.name === "VolantiniPro" && b.url === "https://www.volantinipro.it/" && b.email === "info@volantinipro.it"), "manca JSON-LD Organization statico coerente");
  assert.ok(jsonLdBlocks.some((b) => b["@type"] === "WebSite" && b.url === "https://www.volantinipro.it/"), "manca JSON-LD WebSite statico");
  for (const block of jsonLdBlocks) assert.equal(block["@context"], "https://schema.org");
  // Nessun indirizzo fisico inventato (FASE 5: "NON inventare indirizzo fisico").
  assert.doesNotMatch(src, /"address"\s*:/);
  assert.doesNotMatch(src, /LocalBusiness/);
});

// TICKET — GOOGLE SEARCH CONSOLE READINESS: bug reale trovato in audit live
// (homepage produzione mostrava Organization/WebSite DUPLICATI: uno statico
// da index.html, uno iniettato da SeoMeta.jsx via useEffect, perché non
// condividevano lo stesso marker data-seo-jsonld e setJsonLd() non poteva
// trovare/riusare quello statico). Fix: stesso attributo su entrambi i lati
// -> SeoMeta.jsx aggiorna in place l'elemento statico invece di duplicarlo.
test("index.html: gli script JSON-LD statici (organization/website) portano lo stesso data-seo-jsonld usato da SeoMeta.jsx, per evitare duplicati a runtime", () => {
  const src = read("index.html");
  assert.match(src, /<script type="application\/ld\+json" data-seo-jsonld="organization">/);
  assert.match(src, /<script type="application\/ld\+json" data-seo-jsonld="website">/);
  assert.deepEqual(Object.keys(getPageJsonLd("home")), ["organization", "website", "services", "faqpage", "breadcrumb"]);
  const seoMetaSrc = read("src/layouts/public/SeoMeta.jsx");
  assert.match(seoMetaSrc, /querySelector\(`script\[data-seo-jsonld="\$\{id\}"\]`\)/);
});

test("manifest.webmanifest: valido, referenzia solo icone realmente presenti in public/", () => {
  const manifest = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(manifest.name, "VolantiniPro");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0);
  for (const icon of manifest.icons) {
    const iconPath = icon.src.replace(/^\//, "");
    assert.ok(fs.existsSync(path.join(root, "public", iconPath)), `icona referenziata ma assente: ${icon.src}`);
  }
});

// ── SeoMeta.jsx ─────────────────────────────────────────────────────────
test('SEO metadata policy keeps canonical host stable and private paths noindex', async () => {
 const { getRouteMetadata, SEO_ROUTES } = await import('../src/lib/seo/routePolicy.js');
 for (const [path] of SEO_ROUTES) { const metadata = getRouteMetadata(path); assert.equal(metadata.canonical, 'https://www.volantinipro.it' + path); assert.equal(metadata.robots, 'index, follow'); assert.ok(metadata.title); assert.ok(metadata.description); }
 for (const path of ['/admin','/dashboard','/customer/campaigns/a/tracking','/supplier','/login','/auth/callback','/driver/assignment/a','/campagna/a','/le-mie-analisi','/configuratore','/analisi-campagna','/unknown']) { const metadata=getRouteMetadata(path); assert.equal(metadata.indexable,false,path); assert.equal(metadata.robots,'noindex, nofollow',path); assert.equal(metadata.canonical,null,path); }
 const source=read('src/layouts/public/SeoMeta.jsx'); assert.match(source,/getRouteMetadata\(window.location.pathname\)/); assert.match(source,/const siteUrl = SITE_URL/);
});

test("structuredData.js: nessun dato di contatto hardcoded, riusa contactConfig.js", () => {
  const src = read("src/lib/seo/structuredData.js");
  assert.match(src, /import \{ SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY \} from "\.\.\/contactConfig\.js"/);
  assert.doesNotMatch(src, /"info@volantinipro\.it"/);
  assert.doesNotMatch(src, /3517673737|351 767/);
});

// ── FAQPage JSON-LD: stessa fonte delle FAQ realmente visibili in home ──
test("Home: niente FAQPage (le risposte dell'accordion non sono nell'HTML finché non si apre); FAQ della home invariate", () => {
  assert.equal(faqs.length, 6);
  for (const f of faqs) {
    assert.ok(f.q && f.q.length > 0);
    assert.ok(f.a && f.a.length > 0);
  }
  assert.equal(getPageJsonLd("home").faqpage, null);
});

test("FAQPage/Service JSON-LD solo sulle pagine con FAQ visibili, mai su pagine app/private/legali", () => {
  for (const page of ["quick", "consultant", "preventivo", "privacy", "terms", "cookie", "step1", "dashboard", undefined]) {
    assert.equal(getPageJsonLd(page).faqpage, null, String(page));
    assert.equal(getPageJsonLd(page).services, null, String(page));
  }
});

// ── Service JSON-LD: stessa fonte dei servizi realmente visibili in home ─
test("ServicesSection.jsx esporta i servizi, SeoMeta.jsx li usa per il JSON-LD Service (nessun dato inventato)", async () => {
  assert.equal(services.length, 3);
  const titles = services.map((s) => s.title);
  assert.deepEqual(titles, ["Door to Door", "Hand to Hand", "Business Distribution"]);
  const src = read("src/layouts/public/SeoMeta.jsx");
  assert.match(src, /import \{ services \} from "\.\.\/\.\.\/components\/home\/ServicesSection\.jsx"/);
  assert.match(src, /homeServicesJsonLd\(services\)/);
});

// ── BreadcrumbList: solo pagine interne, mai su home/pagine private ────
test("BreadcrumbList solo sulle pagine interne di contenuto, mai su home/app", () => {
  assert.equal(getPageJsonLd("home").breadcrumb, null);
  assert.equal(getPageJsonLd("step1").breadcrumb, null);
  for (const page of ["quick", "consultant", "preventivo", "privacy", "terms", "cookie", "prices", "city-rho"]) {
    assert.equal(getPageJsonLd(page).breadcrumb["@type"], "BreadcrumbList", page);
  }
});

// ── Nessuna route admin/private nella sitemap o citata come indicizzabile ─
test("Nessuna route admin/dashboard/customer/supplier compare in sitemap.xml o robots.txt come Allow esplicito", () => {
  const sitemap = read("public/sitemap.xml");
  const robots = read("public/robots.txt");
  for (const priv of ["/admin", "/dashboard", "/customer", "/supplier"]) {
    assert.doesNotMatch(sitemap, new RegExp(priv.replace("/", "\\/")));
    assert.doesNotMatch(robots, new RegExp(`Allow:\\s*${priv.replace("/", "\\/")}`));
  }
});
