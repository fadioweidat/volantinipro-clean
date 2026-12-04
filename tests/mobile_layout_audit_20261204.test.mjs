import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../'+p, import.meta.url), 'utf8');
test('mobile Step 4 shrinks grid tracks instead of clipping the viewport', () => {
  const s = read('src/pages/public/configurator/Step4.jsx');
  const p = read('src/pages/public/configurator/step4/Step4PricingSummaryPanel.jsx');
  assert.match(s, /gridTemplateColumns: isMobile \? "minmax\(0,1fr\)" : "minmax\(0,1fr\) 290px"/);
  assert.match(s, /\.vp-step4-columns > \* \{ min-width:0; max-width:100%; \}/);
  assert.match(s, /grid-template-columns:minmax\(0,1fr\) minmax\(0,auto\)/);
  assert.match(p, /className="vp-step4-investment-total"/);
  assert.match(p, /eur\(vatSummary\.gross\)/);
  assert.match(p, /eur\(vatSummary \? vatSummary\.vatAmount : total \* 0\.22\)/);
});
test('contact is in normal flow on mobile, still available and dismissible', () => {
  const c = read('src/components/common/PublicContactBox.jsx');
  const css = read('src/components/common/public-contact-box.css');
  const r = read('src/app/PublicRoutes.jsx');
  assert.equal((c.match(/className="vp-public-contact-box"/g) || []).length,3);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*position: static !important/);
  assert.match(c, /position: "fixed"/);
  assert.match(c, /data-testid="public-contact-box-dismiss"/);
  assert.ok(r.indexOf('<PublicContactBox compactOnMobile=') < r.indexOf('{showFooter && <Footer'));
});
test('home client selects mobile navigation on its first browser render', () => {
  const s=read('src/components/home/VolantiniProHeroMap.jsx');
  assert.match(s, /useState\(\(\) => typeof window !== "undefined" && window\.innerWidth < bp\)/);
  assert.match(s, /typeof window === "undefined" && <details className="vp-home-snapshot-menu"/);
  assert.match(read('scripts/prerender-seo.mjs'), /metadata\.page === 'home' \? .{0,80}data-vp-home-critical/);
});
