// <lastmod> reali della sitemap (2026-12-18): per ogni pagina, data dell'ultimo
// commit git che ha toccato i file da cui nasce il suo contenuto.
//
// Il clone di Vercel e' poco profondo (git log non vede i commit vecchi), quindi
// le date si salvano anche in src/lib/seo/sitemapLastmod.json, generato da qui
// con la history completa:  node scripts/seo-lastmod.mjs --write
// Al build il prerender usa la data piu' recente fra manifest e git.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const PRICING = 'src/lib/pricing';
const CITY = ['src/pages/public/SeoLandingPages.jsx', 'src/lib/seo/cityPagesData.js', 'src/lib/seo/cityMetaCopy.js', PRICING];
export const PAGE_SOURCES = {
  home: ['src/pages/public/HomePage.jsx', 'src/components/home', PRICING],
  'service-door-to-door': ['src/pages/public/ServicePages.jsx', 'src/lib/seo/servicePagesContent.js'],
  'service-hand-to-hand': ['src/pages/public/ServicePages.jsx', 'src/lib/seo/servicePagesContent.js'],
  'service-business': ['src/pages/public/ServicePages.jsx', 'src/lib/seo/servicePagesContent.js'],
  'milano-landing': ['src/pages/public/MilanoLandingPage.jsx', 'src/lib/seo/milanoLandingContent.js', ...CITY],
  prices: ['src/pages/public/SeoLandingPages.jsx', 'src/lib/seo/pricesPageContent.js', PRICING],
  preventivo: ['src/pages/public/ServiceCenter.jsx'],
  quick: ['src/pages/public/QuickQuotePage.jsx'],
  consultant: ['src/pages/public/ConsultantPage.jsx'],
  'supplier-landing': ['src/pages/public/SupplierLandingPage.jsx'],
  privacy: ['src/pages/public/LegalPage.jsx'],
  terms: ['src/pages/public/LegalPage.jsx'],
  cookie: ['src/pages/public/LegalPage.jsx'],
};
export const sourcesFor = (page) => PAGE_SOURCES[page] || (page.startsWith('city-') ? CITY : null);

const git = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

// Commit di confine di un clone poco profondo (Vercel): git li mostra come se
// aggiungessero TUTTI i file, quindi la loro data non e' una modifica reale.
function shallowBoundaries(root) {
  try {
    const file = git(root, ['rev-parse', '--git-path', 'shallow']);
    const full = path.isAbsolute(file) ? file : path.join(root, file);
    return new Set(fs.existsSync(full) ? fs.readFileSync(full, 'utf8').split(/\s+/).filter(Boolean) : []);
  } catch {
    return new Set();
  }
}

/** YYYY-MM-DD dell'ultimo commit sui file della pagina, o null se git non lo sa. */
export function gitLastmod(root, page, boundaries = shallowBoundaries(root)) {
  const files = sourcesFor(page);
  if (!files) return null;
  try {
    const [sha, date] = git(root, ['log', '-1', '--format=%H %cs', '--', ...files]).split(' ');
    if (!sha || boundaries.has(sha)) return null;
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  } catch {
    return null;
  }
}

const newest = (...dates) => dates.filter(Boolean).sort().at(-1) || null;

/** Data per la sitemap: la piu' recente fra manifest committato e git del build. */
export function lastmodFor(root, manifest, page) {
  return newest(manifest[page], gitLastmod(root, page));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.cwd();
  const { SEO_ROUTES } = await import(pathToFileURL(path.join(root, 'src/lib/seo/routePolicy.js')).href);
  const manifest = Object.fromEntries(SEO_ROUTES.map(([, page]) => [page, gitLastmod(root, page)]));
  const missing = Object.entries(manifest).filter(([, d]) => !d).map(([p]) => p);
  if (missing.length) throw new Error(`Nessuna data git per: ${missing.join(', ')}`);
  const json = JSON.stringify(manifest, null, 2) + '\n';
  if (process.argv.includes('--write')) fs.writeFileSync(path.join(root, 'src/lib/seo/sitemapLastmod.json'), json);
  else process.stdout.write(json);
}
