import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildExplicitNominatimParams, hasExplicitCivicComponents, matchesRequestedCivic } from '../src/lib/step2/addressIntent.js';
import { normalizeNominatimGeocodeResult } from '../src/lib/geocoding/canonicalizeItalianMunicipalityName.js';

test('Milano exact civic: structured explicit lookup, not municipality query', () => {
  for (const [q,street] of [['Via Antonio Oroboni 10, Milano','10 Via Antonio Oroboni'],['Viale Certosa 330 Milano','330 Viale Certosa']]) {
    const p = buildExplicitNominatimParams(q);
    assert.equal(p.get('street'),street);
    assert.equal(p.get('city'),'Milano');
    assert.equal(p.has('q'),false);
    assert.equal(p.get('addressdetails'),'1');
  }
  for(const q of ['Cormano','Via Torino, Milano','Via Roma 10, Monza']) {
    assert.equal(buildExplicitNominatimParams(q).get('q'),q);
  }
});
test('explicit civic components preserved for provider building/shop result, not fabricated', () => {
  const row = { place_id:123, addresstype:'shop', lat:'45.5',lon:'9.1',display_name:'Via Antonio Oroboni 10, Milano', address:{road:'Via Antonio Oroboni',house_number:'10',city:'Milano',country_code:'it'} };
  assert.equal(hasExplicitCivicComponents(row),true);
  const point={...normalizeNominatimGeocodeResult(row,{addressLike:true}),placeType:'address'};
  assert.equal(matchesRequestedCivic('Via Antonio Oroboni 10, Milano',point),true);
  assert.equal(matchesRequestedCivic('Via Antonio Oroboni 11, Milano',point),false);
  assert.equal(hasExplicitCivicComponents({...row,addresstype:'neighbourhood'}),false);
  assert.equal(hasExplicitCivicComponents({...row,address:{...row.address,house_number:undefined}}),false);
});
test('explicit search invalidates late autocomplete and fallback stays available', () => {
  const s=readFileSync(new URL('../src/pages/public/configurator/Step2.jsx',import.meta.url),'utf8');
  const p=readFileSync(new URL('../src/pages/public/configurator/step2/Step2TerritoryControlsPanel.jsx',import.meta.url),'utf8');
  assert.match(s,/\+\+explicitGeocodeRevisionRef\.current/);
  assert.match(s,/explicitRevision === explicitGeocodeRevisionRef\.current/);
  assert.match(s,/if \(autocompleteCurrent\(\)\) setGeocodeSuggestions\(\[\]\)/);
  assert.match(s,/requestedCivicNumber\(search\) \? "address"/);
  assert.match(p,/geocodeSuggestions.length === 0 \|\| \(requestedCivicNumber\(search\)/);
});
