import { CITY_SLUGS, PRICES_PATH, PRICES_PAGE_KEY, cityPageKey, cityPath } from './seoLandingRoutes.js';
import { formatEuro } from './cityPagesData.js';
import { cityMetaDescription, cityMetaTitle } from './cityMetaCopy.js';
import { getDoorToDoorCampaignMinimum, getStartingPricePerThousand } from '../pricing/homepagePricing.js';

export const SITE_URL = 'https://www.volantinipro.it';

// Pagine citta' (tabella v2 approvata 2026-11-15): numeri ISTAT e prezzo dal
// motore, mai scritti a mano. Regole in cityMetaCopy.js.
const cityMeta = (slug) => [cityMetaTitle(slug), cityMetaDescription(slug)];
export const metaByPage = {
  home: [
    "Distribuzione volantini Milano e Lombardia | VolantiniPro",
    // Prezzo minimo dal motore (TERRITORY_MINIMUMS, Milano città = €120): stesso
    // testo statico di index.html, verificato da tests/seo_technical.test.mjs.
    `Distribuzione volantini a Milano e in Lombardia: prezzi chiari da ${formatEuro(getDoorToDoorCampaignMinimum())}, dati ISTAT reali e tracciamento GPS opzionale. Calcola il preventivo online e scarica il PDF.`,
  ],
  quick: [
    "Preventivo rapido distribuzione volantini | VolantiniPro",
    "Richiedi una stima rapida per la tua campagna di distribuzione volantini: servizio, zona e quantità in pochi passaggi.",
  ],
  consultant: [
    "Parla con un consulente VolantiniPro",
    "Lascia un messaggio: un consulente VolantiniPro ti ricontatta per preparare al telefono il preventivo della tua campagna di distribuzione volantini.",
  ],
  preventivo: [
    "Configura il tuo preventivo | VolantiniPro",
    "Configura zona, servizio e quantità per la distribuzione volantini, ottieni il preventivo online e scarica il PDF.",
  ],
  login: ["Login cliente | VolantiniPro", "Accedi alla dashboard VolantiniPro con magic link sicuro via email."],
  dashboard: ["Dashboard cliente | VolantiniPro", "Monitora campagne, tracking GPS, Smart Pairing e report finali."],
  campaign: ["Dashboard campagna | VolantiniPro", "Stato campagna, percorso GPS, statistiche di distribuzione, proof foto e report PDF."],
  privacy: ["Privacy Policy | VolantiniPro", "Informativa privacy per clienti e utenti VolantiniPro."],
  terms: ["Termini e condizioni | VolantiniPro", "Condizioni d'uso del servizio VolantiniPro."],
  cookie: ["Cookie Policy | VolantiniPro", "Informazioni sui cookie tecnici, analytics e preferenze del sito VolantiniPro."],
  "service-door-to-door": [
    "Volantinaggio porta a porta Milano | VolantiniPro",
    // Minimo a campagna dal motore (Milano città = €120), mai scritto a mano.
    `Distribuzione volantini porta a porta nelle cassette postali a Milano e in Lombardia. Da ${formatEuro(getDoorToDoorCampaignMinimum())} + IVA, report finale e GPS opzionale. Preventivo online.`,
  ],
  "service-hand-to-hand": [
    "Volantinaggio Hand to Hand e distribuzione a mano",
    "Distribuzione volantini a mano in punti ad alto passaggio pedonale, con POI strategici e report finale. Tracking GPS opzionale.",
  ],
  "service-business": [
    "Distribuzione Volantini Business | VolantiniPro",
    "Distribuzione volantini mirata ad aziende, negozi e uffici, con coordinamento multi-sede e report finale. Tracking GPS come opzione aggiuntiva.",
  ],
  "supplier-landing": [
    "Lavora con noi: diventa fornitore | VolantiniPro",
    "Agenzie di distribuzione, centri stampa e squadre: candidati come fornitore VolantiniPro e ricevi richieste di distribuzione volantini nella tua zona.",
  ],
  [PRICES_PAGE_KEY]: [
    "Prezzi distribuzione volantini: tabella per zona | VolantiniPro",
    `Quanto costa distribuire volantini: porta a porta da ${formatEuro(getStartingPricePerThousand('d2d'))} ogni 1.000 per grandi quantità, minimo da ${formatEuro(getDoorToDoorCampaignMinimum())} a campagna. Prezzi per 5.000 e 10.000, IVA esclusa.`,
  ],
  ...Object.fromEntries(CITY_SLUGS.map((slug) => [cityPageKey(slug), cityMeta(slug)])),
  "milano-landing": cityMeta("milano"),
};
export const SEO_ROUTES = [
 ['/', 'home'], ['/servizi/door-to-door','service-door-to-door'], ['/servizi/hand-to-hand','service-hand-to-hand'], ['/servizi/business','service-business'], ['/distribuzione-volantini-milano','milano-landing'], ['/preventivo','preventivo'], ['/preventivo-rapido','quick'], ['/consulente','consultant'], ['/lavora-con-noi','supplier-landing'], ['/privacy','privacy'], ['/termini','terms'], ['/cookie-policy','cookie'],
 [PRICES_PATH, PRICES_PAGE_KEY], ...CITY_SLUGS.map((slug) => [cityPath(slug), cityPageKey(slug)])
];
// Pagine pubbliche ma solo form, senza contenuto da indicizzare: restano
// raggiungibili ma fuori dalla sitemap (2026-12-18). /preventivo-rapido e'
// pagina di contenuto e resta in sitemap (decisione del titolare).
export const SITEMAP_EXCLUDED_ROUTES = new Set(['/consulente']);
export const SITEMAP_ROUTES = SEO_ROUTES.filter(([route]) => !SITEMAP_EXCLUDED_ROUTES.has(route));
export function getRouteMetadata(path) {
 const normalized = path === '/' ? '/' : path.replace(/\/+$/, '');
 const match = SEO_ROUTES.find(([route]) => route === normalized);
 const page = match?.[1];
 const [title, description] = metaByPage[page] || ['VolantiniPro — applicazione', 'Accedi agli strumenti VolantiniPro.'];
 return {path: normalized, page, title, description, canonical: match ? SITE_URL + normalized : null, robots: match ? 'index, follow' : 'noindex, nofollow', indexable: !!match};
}
