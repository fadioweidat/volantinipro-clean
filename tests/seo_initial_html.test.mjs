import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SEO_ROUTES, getRouteMetadata } from '../src/lib/seo/routePolicy.js';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const escape = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const expectedH1 = {
  home: /Distribuisci volantini/, 'service-door-to-door': /Distribuzione Volantini Door to Door/,
  'service-hand-to-hand': /Distribuzione Volantini Hand to Hand/, 'service-business': /Distribuzione Volantini per Aziende e Negozi/,
  'milano-landing': /Distribuzione volantini a Milano/, preventivo: /Richiedi un Preventivo/,
  quick: /Preventivo rapido/, consultant: /Parla con un consulente/, 'supplier-landing': /Lavora con noi/,
  privacy: /Privacy Policy/, terms: /Termini e condizioni/, cookie: /Cookie Policy/,
  prices: /Prezzi della distribuzione volantini/,
  'city-monza': /Distribuzione volantini a Monza/, 'city-bergamo': /Distribuzione volantini a Bergamo/,
  'city-brescia': /Distribuzione volantini a Brescia/, 'city-como': /Distribuzione volantini a Como/,
  'city-varese': /Distribuzione volantini a Varese/, 'city-sesto-san-giovanni': /Distribuzione volantini a Sesto San Giovanni/,
  'city-cinisello-balsamo': /Distribuzione volantini a Cinisello Balsamo/,
  'city-cologno-monzese': /Distribuzione volantini a Cologno Monzese/,
  'city-paderno-dugnano': /Distribuzione volantini a Paderno Dugnano/,
  'city-bresso': /Distribuzione volantini a Bresso/,
  'city-cormano': /Distribuzione volantini a Cormano/,
  'city-bollate': /Distribuzione volantini a Bollate/,
  'city-segrate': /Distribuzione volantini a Segrate/,
  'city-pioltello': /Distribuzione volantini a Pioltello/,
  'city-cernusco-sul-naviglio': /Distribuzione volantini a Cernusco sul Naviglio/,
  'city-san-donato-milanese': /Distribuzione volantini a San Donato Milanese/,
  'city-san-giuliano-milanese': /Distribuzione volantini a San Giuliano Milanese/,
  'city-rozzano': /Distribuzione volantini a Rozzano/,
  'city-corsico': /Distribuzione volantini a Corsico/,
  'city-assago': /Distribuzione volantini ad Assago/,
  'city-rho': /Distribuzione volantini a Rho/,
  'city-pero': /Distribuzione volantini a Pero/,
  'city-settimo-milanese': /Distribuzione volantini a Settimo Milanese/,
};
const bodyText = html => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
for (const [route, page] of SEO_ROUTES) {
  test(`initial HTTP artifact: ${route} has its real content and stable metadata before JS`, () => {
    const html = read(`dist/${route === '/' ? '' : route.slice(1) + '/'}index.html`);
    const metadata = getRouteMetadata(route);
    assert.ok(html.includes(`<title>${metadata.title}</title>`), route);
    assert.ok(html.includes(`name="description" content="${escape(metadata.description)}"`));
    assert.equal((html.match(/name="description"/g) || []).length, 1);
    assert.ok(html.includes(`href="${metadata.canonical}"`));
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
    assert.match(html, /name="robots" content="index, follow"/);
    assert.ok(html.includes(`property="og:url" content="${metadata.canonical}"`));
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1];
    assert.ok(h1, 'H1 is already in the response');
    assert.match(bodyText(h1), expectedH1[page]);
    assert.ok(bodyText(html.match(/<body[\s\S]*?<\/body>/)[0]).length > 300);
    assert.doesNotMatch(html, /Caricamento programma\.\.\./);
    assert.match(html, /data-seo-snapshot=/);
    assert.match(html, /<script type="module"/);
  });
}
test('only approved indexable URLs enter sitemap and metadata are unique', () => {
  const xml = read('dist/sitemap.xml');
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
  // 2026-12-18: /consulente (solo form) resta pubblica ma fuori dalla sitemap; /preventivo-rapido resta dentro.
  assert.deepEqual(urls, SEO_ROUTES.filter(([route]) => route !== '/consulente').map(([route]) => getRouteMetadata(route).canonical));
  assert.equal(urls.length, 35);
  assert.ok(urls.includes('https://www.volantinipro.it/preventivo-rapido'));
  assert.equal(new Set(SEO_ROUTES.map(([route]) => getRouteMetadata(route).title)).size, SEO_ROUTES.length);
  assert.equal(new Set(SEO_ROUTES.map(([route]) => getRouteMetadata(route).description)).size, SEO_ROUTES.length);
});
test('private/app/unknown responses use non-indexable shell rather than marketing snapshot', () => {
  const shell = read('dist/app-shell.html');
  assert.match(shell, /name="robots" content="noindex, nofollow"/);
  assert.doesNotMatch(shell, /data-seo-snapshot=|rel="canonical"|<h1/);
  const config = JSON.parse(read('vercel.json'));
  assert.deepEqual(config.rewrites.at(-1), { source: '/(.*)', destination: '/app-shell.html' });
  for (const route of ['/configuratore','/analisi-campagna','/admin','/customer/a','/supplier','/driver/a','/login','/auth/callback','/campagna/a','/le-mie-analisi','/unknown']) {
    assert.equal(getRouteMetadata(route).indexable, false);
    assert.ok(!config.rewrites.some(rule => rule.source === route));
  }
  assert.deepEqual(config.rewrites[0], {source:'/app-driver',destination:'/app-driver/index.html'});
});
test('initial homepage exposes actual service destinations as links and bootstrap remains unchanged', () => {
  const html = read('dist/index.html');
  for (const route of ['/servizi/door-to-door','/servizi/hand-to-hand','/servizi/business','/distribuzione-volantini-milano','/consulente']) {
    assert.ok(html.includes(`href="${route}"`), route);
  }
  assert.match(read('src/main.jsx'), /createRoot\(document.getElementById\("root"\)\)\.render/);
  const milano = read('dist/distribuzione-volantini-milano/index.html');
  for (const route of ['/servizi/door-to-door','/servizi/hand-to-hand','/servizi/business','/preventivo','/consulente']) {
    assert.ok(milano.includes(`href="${route}"`), route);
  }
});

test('Milano landing matches local commercial search intent and links to prices', () => {
  const html = read('dist/distribuzione-volantini-milano/index.html');
  const plain = bodyText(html);
  assert.match(plain, /Vuoi distribuire volantini a Milano\?/);
  assert.match(plain, /Come richiedere la distribuzione di volantini a Milano/);
  assert.match(plain, /Quanto costa distribuire volantini a Milano\?/);
  assert.match(html, /href="\/prezzi-distribuzione-volantini"/);
  assert.match(html, /href="\/preventivo"/);
  assert.match(html, /href="\/consulente"/);
  assert.match(html, /name="robots" content="index, follow"/);
});

// This catches missing assets in the built SEO HTML. It does not guarantee that
// a Googlebot scan across concurrent Vercel deployments cannot miss stale hashes.
test('all SEO HTML references point to assets present in the same build', () => {
  for (const [route] of SEO_ROUTES) {
    const filename = `dist/${route === '/' ? '' : route.slice(1) + '/'}index.html`;
    const html = read(filename);
    const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)]
      .map(match => match[1].split(/[?#]/)[0]);
    assert.ok(assets.length > 0, `${route}: no assets found`);
    for (const asset of assets) {
      assert.ok(fs.existsSync(new URL(`../dist${asset}`, import.meta.url)),
        `${route} references missing build asset ${asset}`);
    }
  }
});

test('homepage declares one stable 192x192 PNG favicon in prerendered HTML', () => {
  const html = read('dist/index.html');
  for (const file of ['favicon.ico', 'favicon.png', 'favicon.svg']) {
    assert.ok(fs.existsSync(new URL(`../dist/${file}`, import.meta.url)), `missing ${file}`);
  }
  const iconLinks = [...html.matchAll(/<link[^>]*rel="icon"[^>]*>/g)].map(match => match[0]);
  assert.equal(iconLinks.length, 1, 'homepage must declare one canonical favicon');
  assert.match(iconLinks[0], /type="image\/png"/);
  assert.match(iconLinks[0], /sizes="192x192"/);
  assert.match(iconLinks[0], /href="\/favicon\.png"/);
  assert.doesNotMatch(html, /rel="alternate icon"/);
});

test('mobile homepage snapshot has critical hero CSS and native usable navigation before JS', () => {
  const html = read('dist/index.html');
  assert.match(html, /<style data-vp-home-critical>[\s\S]*?\.vph-copy h1[\s\S]*?<\/style>/);
  assert.match(html, /@media \(max-width:1279px\)[\s\S]*?\.vp-home-hero-desktop-links/);
  const menu = html.match(/<details class="vp-home-snapshot-menu"[\s\S]*?<\/details>/)?.[0];
  assert.ok(menu, 'snapshot menu');
  for (const href of ['/preventivo','/login','/#prezzi','/#contatti']) assert.ok(menu.includes('href="'+href+'"'));
  assert.doesNotMatch(read('dist/app-shell.html'), /data-vp-home-critical/);
});

test('initial home and quote HTML include shared responsive layout before React', () => {
  for (const file of ['dist/index.html','dist/preventivo/index.html']) {
    const html = read(file);
    const css = html.match(/<style data-vp-snapshot-layout>([\s\S]*?)<\/style>/)?.[1];
    assert.ok(css, file);
    assert.match(css, /\*\{box-sizing:border-box;margin:0;padding:0\}/);
    assert.match(css, /@media\(max-width:980px\)/);
    assert.doesNotMatch(css, /html,body\{overflow-x:hidden\}/);
  }
  assert.doesNotMatch(read('dist/app-shell.html'), /data-vp-snapshot-layout/);
});

test('2026-12-18: JSON-LD per pagina nell HTML iniziale, senza duplicati, FAQ dalle FAQ renderizzate', () => {
  for (const [route, page] of SEO_ROUTES) {
    const html = read(`dist/${route === '/' ? '' : route.slice(1) + '/'}index.html`);
    const entries = [...html.matchAll(/<script type="application\/ld\+json" data-seo-jsonld="([^"]+)">([\s\S]*?)<\/script>/g)];
    const schemas = Object.fromEntries(entries.map(([, id, json]) => [id, JSON.parse(json)]));
    assert.equal(entries.length, Object.keys(schemas).length, route + ': JSON-LD duplicato');
    assert.doesNotMatch(html, /aggregateRating|"Review"/, route);
    const org = schemas.organization;
    assert.equal(org?.['@type'], 'Organization', route);
    assert.equal(org.telephone, '+39 351 767 3737');
    assert.equal(org.vatID, 'IT04856200615');
    assert.deepEqual(org.areaServed.map((a) => a.name), ['Milano', 'Lombardia']);
    assert.equal(org.makesOffer.itemOffered.name, 'Distribuzione volantini porta a porta');
    assert.equal(org.makesOffer.priceSpecification.minPrice, 120);
    assert.equal(org.makesOffer.priceSpecification.valueAddedTaxIncluded, false);
    assert.equal(org.address, undefined, 'nessuna sede legale');
    if (page === 'home') {
      assert.equal(schemas.breadcrumb, undefined);
      assert.equal(schemas.faqpage, undefined, 'home: risposte FAQ non nell HTML (accordion chiuso)');
      continue;
    }
    assert.equal(schemas.breadcrumb?.['@type'], 'BreadcrumbList', route);
    assert.equal(schemas.breadcrumb.itemListElement.at(-1).item, getRouteMetadata(route).canonical, route);
    if (schemas.faqpage) {
      // Ogni domanda e risposta del FAQPage e' testo renderizzato nella pagina.
      const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      for (const q of schemas.faqpage.mainEntity) {
        assert.ok(text.includes(q.name), `${route}: domanda non in pagina: ${q.name}`);
        assert.ok(text.includes(q.acceptedAnswer.text), `${route}: risposta non in pagina: ${q.name}`);
      }
    }
    if (page.startsWith('service-') || page.startsWith('city-') || page === 'milano-landing' || page === 'prices') {
      assert.ok(schemas.faqpage?.mainEntity.length, route + ': FAQPage mancante');
      assert.equal(schemas.services?.['@type'], 'Service', route);
    }
  }
  const shell = read('dist/app-shell.html');
  assert.doesNotMatch(shell, /data-seo-jsonld="(?:services|faqpage|breadcrumb)"/);
});

test('2026-12-18: breadcrumb visibile = BreadcrumbList su servizi, Milano, città e prezzi', () => {
  for (const [route, page] of SEO_ROUTES) {
    if (!(page.startsWith('service-') || page.startsWith('city-') || page === 'milano-landing' || page === 'prices')) continue;
    const html = read(`dist/${route.slice(1)}/index.html`);
    const nav = html.match(/<nav aria-label="Breadcrumb"[\s\S]*?<\/nav>/)?.[0];
    assert.ok(nav, route + ': breadcrumb visibile mancante');
    const visible = [...nav.matchAll(/<(?:a|span)[^>]*>([^<]+)<\/(?:a|span)>/g)].map((m) => m[1]).filter((t) => t !== '›');
    const ld = JSON.parse(html.match(/data-seo-jsonld="breadcrumb">([\s\S]*?)<\/script>/)[1]);
    assert.deepEqual(visible, ld.itemListElement.map((i) => i.name), route);
    assert.match(nav, /aria-current="page"/);
  }
  const door = read('dist/servizi/door-to-door/index.html').match(/<nav aria-label="Breadcrumb"[\s\S]*?<\/nav>/)[0];
  assert.match(door, /href="\/"[^>]*>Home<[\s\S]*href="\/preventivo"[^>]*>Servizi<[\s\S]*>Door to Door</);
  const monza = read('dist/distribuzione-volantini-monza/index.html').match(/<nav aria-label="Breadcrumb"[\s\S]*?<\/nav>/)[0];
  assert.match(monza, />Home<[\s\S]*>Distribuzione volantini<[\s\S]*>Monza</);
});

test('2026-12-18: sitemap con <lastmod> reali, /lavora-con-noi incluso, pagine solo form escluse', async () => {
  const { SITEMAP_ROUTES, SITEMAP_EXCLUDED_ROUTES } = await import('../src/lib/seo/routePolicy.js');
  const xml = read('dist/sitemap.xml');
  const urls = [...xml.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod><\/url>/g)];
  assert.equal(urls.length, (xml.match(/<url>/g) || []).length, 'ogni URL ha il suo lastmod');
  assert.equal(urls.length, SITEMAP_ROUTES.length);
  const locs = urls.map((m) => m[1]);
  assert.ok(locs.includes('https://www.volantinipro.it/lavora-con-noi'));
  for (const route of SITEMAP_EXCLUDED_ROUTES) assert.ok(!locs.includes('https://www.volantinipro.it' + route), route);
  const manifest = JSON.parse(read('src/lib/seo/sitemapLastmod.json'));
  const today = new Date().toISOString().slice(0, 10);
  for (const [route, page] of SITEMAP_ROUTES) {
    const date = urls.find((m) => m[1] === getRouteMetadata(route).canonical)[2];
    assert.ok(date >= manifest[page] && date <= today, `${route}: ${date}`);
  }
  // /lavora-con-noi ha HTML proprio, indicizzabile, con contenuto reale.
  const lavora = read('dist/lavora-con-noi/index.html');
  assert.match(lavora, /<meta name="robots" content="index, follow">/);
  assert.match(lavora, /<link rel="canonical" href="https:\/\/www\.volantinipro\.it\/lavora-con-noi">/);
  assert.match(lavora, /<h1[^>]*>Lavora con noi<\/h1>/);
});

test('2026-12-18: ogni pagina prerenderizzata è attivabile dal client (preloadMarketingPage la conosce)', () => {
  const src = read('src/app/PublicRoutes.jsx');
  const body = src.slice(src.indexOf('export function preloadMarketingPage'), src.indexOf('export function PublicRoutes'));
  for (const [, page] of SEO_ROUTES) {
    if (page.startsWith('city-')) { assert.match(body, /CITY_PAGE_KEYS\.map/); continue; }
    const key = page === 'prices' ? 'PRICES_PAGE_KEY' : page;
    assert.ok(new RegExp(`(?:^|[\\s{,'\\[])${key.replace(/-/g, '\\-')}'?\\]?:`).test(body), `${page} manca in preloadMarketingPage`);
  }
});
