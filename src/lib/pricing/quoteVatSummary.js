import { roundMoney } from './distributionPricing.js';

// Existing Step 4 standard rate, not a new tax or pricing policy.
// grandTotal remains the net total everywhere in the quote contract.
export function buildQuoteVatSummary(netTotal) {
  if (!Number.isFinite(netTotal) || netTotal < 0) return null;
  const net = roundMoney(netTotal);
  const ratePct = 22;
  const vatAmount = roundMoney(net * ratePct / 100);
  return { net, ratePct, vatAmount, gross: roundMoney(net + vatAmount) };
}
