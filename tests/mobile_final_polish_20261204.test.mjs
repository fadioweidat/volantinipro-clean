import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BOOTSTRAP_LAYOUT_CSS, BOOTSTRAP_RUNTIME_CSS } from '../src/layouts/public/bootstrapLayoutCss.js';
const read = p => fs.readFileSync(new URL('../'+p, import.meta.url), 'utf8');
test('snapshot shares runtime layout without masking initial overflow', () => {
  assert.equal(BOOTSTRAP_RUNTIME_CSS, 'html,body{overflow-x:hidden}'+BOOTSTRAP_LAYOUT_CSS);
  assert.match(BOOTSTRAP_LAYOUT_CSS, /\*\{box-sizing:border-box;margin:0;padding:0\}/);
  const b = read('src/layouts/public/Bootstrap.jsx');
  assert.match(b, /s\.textContent = BOOTSTRAP_RUNTIME_CSS/);
  assert.ok(b.indexOf('document.head.appendChild(s)') < b.indexOf('style[data-vp-snapshot-layout]'));
  assert.match(read('scripts/prerender-seo.mjs'), /<style data-vp-snapshot-layout>\$\{BOOTSTRAP_LAYOUT_CSS\}/);
});
test('all three quote badges are in normal flow and cards shrink within narrow grids', () => {
  const s = read('src/pages/public/ServiceCenter.jsx');
  const section = s.slice(s.indexOf('function QuoteSelectionHeader'),s.indexOf('/* ─── MAIN PAGE ─── */'));
  assert.equal((section.match(/alignSelf: "flex-start", marginBottom: 12, maxWidth: "100%"/g)||[]).length,3);
  assert.doesNotMatch(section,/position: "absolute", top: 24, right: 24/);
  assert.match(section,/repeat\(auto-fit, minmax\(min\(100%, 320px\), 1fr\)\)/);
  assert.match(section,/flexWrap: "wrap", gap: 12, marginTop: "auto"/);
});
test('initial homepage contact and footer tracks are constrained on small screens', () => {
  assert.match(read('src/components/home/ContattiSection.jsx'), /className="vp-home-contact-actions"/);
  const css = read('src/components/home/homepage-hero.css');
  assert.match(css, /\.vp-home-contact-actions \{ flex-direction:column !important; min-width:0; max-width:100%; \}/);
  assert.match(css, /\.footer-zones-grid \{ grid-template-columns:repeat\(2,minmax\(0,1fr\)\); \}/);
});
