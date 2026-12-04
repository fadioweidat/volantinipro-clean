// Regression coverage for urgent audit: BUG-01 and BUG-11.
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { CONTROL_PRO_INCLUDED_IDS, buildExtraServicesRegistry, buildExtraServicesById } from "../src/lib/extraServicesRegistry.js";
import { calculateQuotePricing } from "../src/lib/quotePricing.js";
const quickQuotePageSrc = fs.readFileSync(new URL("../src/pages/public/QuickQuotePage.jsx", import.meta.url), "utf8");

// Esegue la logica effettiva del componente (non una riscrittura del test).
function extractQuickQuoteCode(start, end) {
  const from = quickQuotePageSrc.indexOf(start);
  assert.ok(from >= 0, start);
  const to = quickQuotePageSrc.indexOf(end, from);
  assert.ok(to > from, end);
  return quickQuotePageSrc.slice(from, to);
}
const contactCode = extractQuickQuoteCode("const errors = {};", "const handleRequestQuote = async");
const evaluateContacts = new Function("clientForm", "canPrice", "submitState", contactCode + "\nreturn { contactsValid, canSubmit };");
test("BUG-01: CTA disabilitata fino a recapiti validi; nessun invio durante submit o dopo successo", () => {
  const valid = { nome: "Cliente Test", email: "test@example.com", telefono: "" };
  for (const invalid of [{...valid,nome:""}, {...valid,email:""}, {...valid,email:"x"}, {...valid,telefono:"12"}]) {
    assert.deepEqual(evaluateContacts(invalid, true, "idle"), { contactsValid: false, canSubmit: false });
  }
  assert.deepEqual(evaluateContacts(valid, true, "idle"), { contactsValid: true, canSubmit: true });
  assert.equal(evaluateContacts(valid, false, "idle").canSubmit, false);
  assert.equal(evaluateContacts(valid, true, "submitting").canSubmit, false);
  assert.equal(evaluateContacts(valid, true, "success").canSubmit, false);
  assert.match(quickQuotePageSrc, /disabled=\{!canSubmit\}/);
});
const selectionCode = extractQuickQuoteCode("const extraIds = selectedExtraIds", "const [showAdvancedExtras");
const toggleCode = extractQuickQuoteCode("const toggleExtra = (id) =>", "// PREZZO");
const billableIds = new Function("selectedExtraIds", "CONTROL_PRO_INCLUDED_IDS", selectionCode + "\nreturn extraIds;");
const toggleIds = new Function("CONTROL_PRO_INCLUDED_IDS", "setExtraIds", "id", toggleCode + "\ntoggleExtra(id);");
test("BUG-11: GPS + report + PRO, in qualsiasi ordine, addebita 99 euro una sola volta", () => {
  const registry = buildExtraServicesById(buildExtraServicesRegistry({ flyerQty: 10227, dedicatedSupervisionPrice: 45, campaignDurationKnown: false }));
  const gps = "tracking_gps", photo = "photo_report_advanced", pro = "control_pro";
  const price = selected => calculateQuotePricing({ baseCostOverride: 428.63, extras: billableIds(selected, CONTROL_PRO_INCLUDED_IDS).map(id => ({id,price:registry[id].price})) });
  for (const order of [[gps,photo,pro],[gps,pro,photo],[photo,gps,pro],[photo,pro,gps],[pro,gps,photo],[pro,photo,gps]]) {
    let ids = [];
    for (const id of order) toggleIds(CONTROL_PRO_INCLUDED_IDS, updater => { ids = updater(ids); }, id);
    assert.deepEqual(ids, [pro]);
    assert.equal(price(ids).extraCost, 99);
    assert.equal(price(ids).total, 527.63);
    toggleIds(CONTROL_PRO_INCLUDED_IDS, updater => { ids = updater(ids); }, pro);
    assert.equal(price(ids).extraCost, 0);
  }
  assert.equal(price([gps,photo]).extraCost, 110);
  assert.equal(price([gps,photo,pro]).total, 527.63); // difesa per stato preesistente
  assert.match(quickQuotePageSrc, /const extraLineItems = extraIds\.map/);
  assert.match(quickQuotePageSrc, /disabled=\{included\}/);
});
