// JSON-LD delle pagine pubbliche (2026-12-18). Una sola funzione pura usata
// dal prerender (HTML iniziale, senza JavaScript) e da SeoMeta.jsx (dopo la
// navigazione SPA): stessi blocchi, stessi id, nessun duplicato.
//
// Regole: nessuna recensione/rating, nessun indirizzo o societa' terza; prezzi
// solo dal motore; FAQPage solo dove le domande E le risposte sono nell'HTML
// della pagina (pagine servizio, Milano, citta', prezzi), dalla stessa fonte
// dati che le renderizza.
import { SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY } from "../contactConfig.js";
import { getDoorToDoorCampaignMinimum } from "../pricing/homepagePricing.js";
import { SERVICE_PAGE_CONTENT } from "./servicePagesContent.js";
import { milanoLandingContent } from "./milanoLandingContent.js";
import { CITY_PAGES } from "./cityPagesData.js";
import { pricesPageContent } from "./pricesPageContent.js";
import { SERVED_CITIES } from "./seoLandingRoutes.js";
import { breadcrumbTrail } from "./breadcrumbs.js";

export const SITE_URL = "https://www.volantinipro.it";
export const VAT_ID = "IT04856200615";

const LOMBARDIA = { "@type": "AdministrativeArea", name: "Lombardia" };
const cityPlace = (name) => ({ "@type": "City", name, containedInPlace: LOMBARDIA });
const provider = { "@type": "Organization", name: "VolantiniPro", url: `${SITE_URL}/` };
const minimumOffer = (minPrice) => ({
  "@type": "Offer",
  priceCurrency: "EUR",
  priceSpecification: { "@type": "PriceSpecification", minPrice, priceCurrency: "EUR", valueAddedTaxIncluded: false },
});
const faqPage = (faqs) => ({
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

export function organizationJsonLd() {
  return {
    "@type": "Organization",
    name: "VolantiniPro",
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/favicon.png`,
    email: SUPPORT_EMAIL,
    telephone: SUPPORT_PHONE_DISPLAY,
    vatID: VAT_ID,
    areaServed: [cityPlace("Milano"), LOMBARDIA],
    makesOffer: {
      ...minimumOffer(getDoorToDoorCampaignMinimum()),
      itemOffered: { "@type": "Service", name: "Distribuzione volantini porta a porta", serviceType: "Distribuzione volantini", areaServed: [cityPlace("Milano"), LOMBARDIA] },
    },
  };
}

// Pagine con FAQ visibili (domanda + risposta nell'HTML) e un Service proprio.
function contentPage(page) {
  const service = SERVICE_PAGE_CONTENT[page] || (page === "milano-landing" ? milanoLandingContent : null);
  if (service) {
    return {
      faqs: service.faqs,
      service: { "@type": "Service", name: service.h1, serviceType: "Distribuzione volantini", description: service.intro, provider,
        areaServed: page === "milano-landing" ? cityPlace("Milano") : LOMBARDIA },
    };
  }
  if (page === pricesPageContent.pageKey) {
    return {
      faqs: pricesPageContent.faqs,
      service: { "@type": "Service", name: "Distribuzione volantini porta a porta", serviceType: "Distribuzione volantini", description: pricesPageContent.intro, provider,
        areaServed: SERVED_CITIES.map((c) => cityPlace(c.name)), offers: minimumOffer(getDoorToDoorCampaignMinimum()) },
    };
  }
  const city = CITY_PAGES[page];
  if (!city) return null;
  return {
    faqs: city.faqs,
    service: { "@type": "Service", name: city.h1, serviceType: "Distribuzione volantini", description: city.intro, provider,
      areaServed: cityPlace(city.facts.name), offers: minimumOffer(city.facts.minimum) },
  };
}

export function breadcrumbJsonLd(page) {
  const trail = breadcrumbTrail(page);
  if (!trail) return null;
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, i) => ({ "@type": "ListItem", position: i + 1, name: crumb.name, item: SITE_URL + crumb.href })),
  };
}

/**
 * Blocchi JSON-LD per una pagina, per id (data-seo-jsonld). null = blocco
 * assente. homeServices: ItemList dei servizi della home (passato da chi ha
 * gia' importato ServicesSection, per non legare questo modulo a un componente).
 */
export function getPageJsonLd(page, { homeServices = null } = {}) {
  const content = contentPage(page);
  return {
    organization: organizationJsonLd(),
    website: { "@type": "WebSite", name: "VolantiniPro", url: `${SITE_URL}/` },
    services: page === "home" ? homeServices : content?.service || null,
    faqpage: content ? faqPage(content.faqs) : null,
    breadcrumb: breadcrumbJsonLd(page),
  };
}

export function homeServicesJsonLd(services) {
  return {
    "@type": "ItemList",
    itemListElement: services.map((s, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: { "@type": "Service", name: s.title, description: [s.subtitle, ...s.bullets].join(" — "), provider, areaServed: LOMBARDIA },
    })),
  };
}

/** <script> pronti per l'HTML statico; '<' escapato per non chiudere lo script. */
export function jsonLdScripts(blocks) {
  return Object.entries(blocks)
    .filter(([, data]) => data != null)
    .map(([id, data]) => `<script type="application/ld+json" data-seo-jsonld="${id}">${JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c")}</script>`)
    .join("");
}
