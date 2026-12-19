import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../'+p, import.meta.url),'utf8');
const step = read('src/pages/public/configurator/Step2.jsx');
const step4 = read('src/pages/public/configurator/Step4.jsx');

test('stale Milano selection cannot write to another PV or after round-trip', async () => {
  const block = step.slice(step.indexOf('async function selectAddressPointInMilano('),step.indexOf('async function selectMilanoAsNil('));
  const guard = block.slice(block.indexOf('const ownerZoneId'),block.indexOf('if (!milano)'));
  const run = new Function('activeZoneIdRef','milanoSelectionRevisionRef','currentGeocodeSearchRef','search','resolveMilanoCity','apply',
    'return (async()=>{'+guard+'apply(milano); } catch(e){throw e} })()');
  for(const mode of ['unchanged','otherPV','roundTrip','newSearch','newSelection']) {
    const active={current:'pv1'}, revision={current:0}, query={current:'Via Antonio Oroboni 10, Milano'};
    let resume, writes=0;
    const pending=run(active,revision,query,query.current,()=>new Promise(r=>resume=r),()=>writes++);
    if(mode==='otherPV') active.current='pv2';
    if(mode==='roundTrip') {active.current='pv2';revision.current++;active.current='pv1';revision.current++;}
    if(mode==='newSearch') query.current='Viale Certosa 330 Milano';
    if(mode==='newSelection') revision.current++;
    resume({name:'Milano'});
    await pending;
    assert.equal(writes,mode==='unchanged'?1:0,mode);
  }
  assert.match(step,/if \(zoneId !== activeZoneIdRef\.current\) \+\+milanoSelectionRevisionRef\.current/);
});
test('Step 2 exposes the canonical quote plan also used in Step 4, preserving preliminary GIS', () => {
  assert.match(step,/buildMultiPvTerritoryPlan\(campaignZonesOverview, data\.multiPvManualOwners \|\| \{\}\)/);
  assert.match(step4,/buildMultiPvTerritoryPlan\(rawMultiZoneSummary, data\.multiPvManualOwners \|\| \{\}\)/);
  assert.match(step,/campaignZonesOverview\.allZonesReady && activeZoneReadyForQuote && analysisOwnedByActiveZone/);
  assert.match(step,/formatNumber\(multiPvQuotePlan\.totalFamilies, "—"\)/);
  assert.match(step,/multiPvQuotePlan\.rows\.map\(row/);
  assert.match(step,/KPI GIS del singolo PV restano stime preliminari/);
});
test('4 km is a selectable radius and slider reports radius instead of ordinal', () => {
  const radii=read('src/lib/step2/s2Constants.js');
  const raw=radii.match(/const RADIUS_OPTIONS = \[([^\]]+)\]/)[1].split(',').map(Number);
  assert.deepEqual(raw,[.5,1,2,3,4,5,8,10]);
  assert.match(read('src/components/InteractiveRadiusSlider.jsx'),/aria-valuenow=\{options\[previewIndex\]\}/);
});
