import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateQuotePdfBytes } from '../src/lib/pdf/generateQuotePdf.js';
import { buildQuoteVatSummary } from '../src/lib/pricing/quoteVatSummary.js';
import { buildMultiPvTerritoryPlan } from '../src/lib/step2/multiPvTerritoryPlan.js';

// Decodifica windows-1252 esplicita: il PDF usa WinAnsiEncoding (0x80 = €).
// TextDecoder('windows-1252') in alcune versioni di Node (es. 22.21) lascia
// i byte 0x80-0x9F come caratteri di controllo e il test non troverebbe "€".
const CP1252_HIGH = {0x80:'\u20ac',0x82:'\u201a',0x83:'\u0192',0x84:'\u201e',0x85:'\u2026',0x86:'\u2020',0x87:'\u2021',0x88:'\u02c6',0x89:'\u2030',0x8a:'\u0160',0x8b:'\u2039',0x8c:'\u0152',0x8e:'\u017d',0x91:'\u2018',0x92:'\u2019',0x93:'\u201c',0x94:'\u201d',0x95:'\u2022',0x96:'\u2013',0x97:'\u2014',0x98:'\u02dc',0x99:'\u2122',0x9a:'\u0161',0x9b:'\u203a',0x9c:'\u0153',0x9e:'\u017e',0x9f:'\u0178'};
const decode = bytes => Array.from(bytes, b => CP1252_HIGH[b] ?? String.fromCharCode(b)).join('');
const strings = page => [...page.matchAll(/\((.*?)\)\s*Tj/g)].map(m=>m[1]).join(' ');
const expected = [
  [731.97,161.03,893.00],
  [1785.51,392.81,2178.32],
  [3536.59,778.05,4314.64],
];
test('fiscal totals share the existing Step4 standard 22% rate and rounded cents', () => {
  for (const [net,vat,gross] of expected) assert.deepEqual(buildQuoteVatSummary(net),{net,ratePct:22,vatAmount:vat,gross});
  for(const n of [null,undefined,NaN,-1,Infinity,'731.97']) assert.equal(buildQuoteVatSummary(n),null);
});
for(const [index,count] of [2,5,10].entries()) test('PDF '+count+' PV: full identity, individual radii, fiscal block and table pagination', () => {
  // Synthetic layout fixture; prices match the documented QA totals only.
  const [net]=expected[index];
  const rows=Array.from({length:count},(_,i)=>({id:'pv'+i,name:'Punto vendita '+(i+1),
    location:'Via Sede Test '+(i+101)+', Milano',
    radiusKm:i===0?2:i===1?4:3,quantity:10000,families:10000,
    distributionPrice:net/count,municipalities:Array.from({length:i===0?12:2},(_,j)=>({
      name:'Comune Test '+j,families:100,quantity:100,tier:'HINTERLAND_DENSE',ratePerThousand:42,price:4.2
    }))
  }));
  const bytes=generateQuotePdfBytes({service:'Door to Door',generatedAt:'2026-12-04T12:00:00Z',
    campaign:{quantity:count*10000},area:{mainArea:'Milano',radiusKm:3,coveredAreaKm2:28.2,selectedMunicipalities:['Milano']},
    outputs:{estimatedFamilies:count*10000,insertedFlyers:count*10000},
    pointOfSaleBreakdown:{method:'Stima raster',totalFamilies:count*10000,rows},
    pricing:{lines:[{label:'Distribuzione',quantity:count*10000,total:net}],grandTotal:net,vatSummary:buildQuoteVatSummary(net)},
    adminInfo:[{label:'Famiglie stimate',value:String(count*10000)}]
  });
  const raw=decode(bytes);
  const pages=raw.split(/\bstream\r?\n/).slice(1).map(s=>strings(s.split('endstream')[0]));
  const all=pages.join(' ');
  for(const pv of rows){
    const page=pages.find(p=>p.includes(pv.location));
    assert.ok(page,pv.location);
    assert.ok(page.includes(pv.name));
    assert.ok(page.includes('Raggio: '+pv.radiusKm+',0 km'));
    assert.ok(page.includes('EUR/1.000 PV') && page.includes('Comune Test 0'),'heading must stay with first table row');
  }
  assert.ok(!all.includes('HINTERLAND_DENSE'));
  assert.ok(all.includes('Hinterland denso'));
  assert.ok(!all.includes('Superficie coperta'));
  assert.ok(!all.includes('Raggio analisi'));
  assert.ok(pages.some(p=>p.includes('6. Preventivo e costo') && p.includes('Distribuzione') && p.includes('Imponibile \\(IVA esclusa\\)')&&p.includes('IVA 22%')&&p.includes('Totale IVA inclusa')));
  const vat=buildQuoteVatSummary(net);
  const fmt=n=>'€'+n.toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
  for (const n of [vat.net,vat.vatAmount,vat.gross]) assert.ok(all.includes(fmt(n)),fmt(n));
  assert.ok(pages.some(p=>p.includes('AdminInfo / ISTAT summary')&&p.includes(String(count*10000))));
});
test('Step4 explicitly avoids active-PV area and shares VAT with PDF', () => {
  const s=readFileSync(new URL('../src/pages/public/configurator/Step4.jsx',import.meta.url),'utf8');
  assert.match(s,/coveredAreaKm2: isMultiZoneQuote \? null/);
  assert.match(s,/const d2dAreaKm2 = isMultiZoneQuote \? null/);
  assert.match(s,/vatSummary: multiPvVatSummary/);
  assert.match(s,/vatSummary=\{multiPvVatSummary\}/);
  const p=readFileSync(new URL('../src/lib/step2/multiPvTerritoryPlan.js',import.meta.url),'utf8');
  assert.match(p,/location: pv\.source\?\.selectedSearchPoint\?\.label \|\| pv\.location/);
  assert.match(p,/radiusKm: pv\.radiusKm \?\? null/);
});

test('long tables repeat PV identity and keep final economic row with fiscal totals', () => {
  const net=731.97;
  const bytes=generateQuotePdfBytes({service:'Door to Door',generatedAt:'2026-12-04T12:00:00Z',
    campaign:{quantity:20000},area:{mainArea:'Milano'},
    pointOfSaleBreakdown:{method:'Stima raster',totalFamilies:10000,rows:[
      {name:'Punto vendita 1',location:'Via Sede Test 101, Milano',radiusKm:3,quantity:20000,families:10000,distributionPrice:net,
       municipalities:Array.from({length:80},(_,i)=>({name:'Comune lungo '+i,families:125,quantity:250,tier:'MILANO_CORE',ratePerThousand:35,price:8.75}))}
    ]},
    pricing:{lines:Array.from({length:80},(_,i)=>({label:'Voce economica '+i,quantity:100,total:1})),grandTotal:net,vatSummary:buildQuoteVatSummary(net)}
  });
  const pages=decode(bytes).split(/\bstream\r?\n/).slice(1).map(s=>strings(s.split('endstream')[0]));
  const pvPages=pages.filter(p=>p.includes('Comune lungo'));
  assert.ok(pvPages.length>1);
  for(const p of pvPages.slice(1)) assert.ok(p.includes('Punto vendita 1 - continua'));
  const economicPages=pages.filter(p=>p.includes('Voce economica'));
  assert.ok(economicPages.length>1);
  for(const p of economicPages.slice(1)) assert.ok(p.includes('6. Preventivo e costo - continua'));
  assert.ok(economicPages.at(-1).includes('Voce economica 79') && economicPages.at(-1).includes('Totale IVA inclusa'));
  assert.equal(pages.filter(p=>p.includes('Totale IVA inclusa')).length,1);
});
