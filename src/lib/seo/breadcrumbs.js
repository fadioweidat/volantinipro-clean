// Briciole di pane delle pagine pubbliche interne (2026-12-18). Una sola
// fonte per il breadcrumb visibile (components/seo/Breadcrumbs.jsx) e per il
// JSON-LD BreadcrumbList (structuredData.js): i due non possono divergere.
// Solo dati e path, nessun import pesante.
import { CITY_NAMES, CITY_SLUGS, PRICES_PAGE_KEY, PRICES_PATH, cityPageKey } from "./seoLandingRoutes.js";

const HOME = { name: "Home", href: "/", page: "home" };
// "Servizi" non ha una pagina propria: punta al centro servizi /preventivo,
// dove si sceglie fra Door to Door, Hand to Hand e Business.
const SERVICES = { name: "Servizi", href: "/preventivo", page: "preventivo" };
// "Distribuzione volantini": pagina prezzi per zona, che collega tutte le città.
const DISTRIBUTION = { name: "Distribuzione volantini", href: PRICES_PATH, page: PRICES_PAGE_KEY };

const TRAILS = {
  "service-door-to-door": [HOME, SERVICES, { name: "Door to Door", href: "/servizi/door-to-door", page: "service-door-to-door" }],
  "service-hand-to-hand": [HOME, SERVICES, { name: "Hand to Hand", href: "/servizi/hand-to-hand", page: "service-hand-to-hand" }],
  "service-business": [HOME, SERVICES, { name: "Business", href: "/servizi/business", page: "service-business" }],
  "milano-landing": [HOME, DISTRIBUTION, { name: CITY_NAMES.milano, href: "/distribuzione-volantini-milano", page: "milano-landing" }],
  ...Object.fromEntries(CITY_SLUGS.map((slug) => [cityPageKey(slug), [HOME, DISTRIBUTION, { name: CITY_NAMES[slug], href: `/distribuzione-volantini-${slug}`, page: cityPageKey(slug) }]])),
  [PRICES_PAGE_KEY]: [HOME, { name: "Prezzi distribuzione volantini", href: PRICES_PATH, page: PRICES_PAGE_KEY }],
  preventivo: [HOME, { name: "Preventivo", href: "/preventivo", page: "preventivo" }],
  quick: [HOME, { name: "Preventivo rapido", href: "/preventivo-rapido", page: "quick" }],
  consultant: [HOME, { name: "Consulente", href: "/consulente", page: "consultant" }],
  "supplier-landing": [HOME, { name: "Lavora con noi", href: "/lavora-con-noi", page: "lavora-con-noi" }],
  privacy: [HOME, { name: "Privacy Policy", href: "/privacy", page: "privacy" }],
  terms: [HOME, { name: "Termini e condizioni", href: "/termini", page: "terms" }],
  cookie: [HOME, { name: "Cookie Policy", href: "/cookie-policy", page: "cookie" }],
};

/** Percorso Home > ... > pagina corrente, o null (home, pagine private/app). */
export function breadcrumbTrail(page) {
  return TRAILS[page] || null;
}
