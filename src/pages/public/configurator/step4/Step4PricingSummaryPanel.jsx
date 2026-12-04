import React from "react";
import { formatFlyersRange } from "../../../../lib/pricing/handToHandPricing.js";
import { Step1Icon } from "../../../../components/Step1Icon.jsx";
import { C, F } from "../../../../lib/constants.js";

export function Step4PricingSummaryPanel({ tLabel, baseCost, h2hDetail = null, serviceExtras, disc, smartPairingDiscount, data, urgencySurchargePctLabel, urgSurch, subDiscPct, planDiscountAmount, isQuick, total, flyerQty, svcType, kpis, totF, isMultiZoneQuote = false, printingExtra, printingEstimatedPrice, printPriceKnown = true, printingSelected = false, printingLinePrice = 0, artworkRequired = false, artworkSelected = false, graphicLinePrice = 0, graphicServicePrice = 79, grandTotal, vatSummary = null, eur }) {
  const extrasSubtotal = (serviceExtras || []).reduce((sum, e) => {
    const n = typeof e.raw === "number" ? e.raw : Number(String(e.v || "").replace(/[^0-9.,-]/g, "").replace(",", "."));
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);
  const displayTotal = Number.isFinite(grandTotal) ? grandTotal : total;
  const stampaLabel = printingSelected ? (printPriceKnown ? `~${eur(printingLinePrice)} · indicativa` : "Da verificare") : "Non inclusa";
  const graficaLabel = (artworkRequired && artworkSelected) ? eur(graphicLinePrice) : (artworkRequired ? "Non inclusa" : "Non inclusa / €0");
  const row5 = (label, value, opts = {}) => (
    <div className="vp-step4-price-row" style={{ display: "flex", justifyContent: "space-between", paddingBottom: 5, borderBottom: "1px solid rgba(255,255,255,.04)" }}>
      <span style={{ fontFamily: F.sans, fontSize: 12, color: "rgba(255,255,255,.5)", fontWeight: opts.strong ? 800 : 400 }}>{label}</span>
      <span style={{ fontFamily: F.sans, fontSize: 12, fontWeight: opts.strong ? 800 : 600, color: opts.dim ? "rgba(255,255,255,.4)" : "rgba(255,255,255,.78)" }}>{value}</span>
    </div>
  );
  return (
    <div className="vp-step4-price-panel">
      {/* Price breakdown */}
            <div style={{
            display: "flex",
            flexDirection: "column",
            gap: 6,
            marginBottom: 12
          }}>
              <div className="vp-step4-price-row" style={{
              display: "flex",
              justifyContent: "space-between",
              paddingBottom: 5,
              borderBottom: "1px solid rgba(255,255,255,.05)"
            }}>
                <span style={{
                fontFamily: F.sans,
                fontSize: 12,
                color: "rgba(255,255,255,.45)"
              }}>Distribuzione {tLabel}{h2hDetail && <><br /><span style={{ fontSize: 11, color: "rgba(255,255,255,.4)" }}>{h2hDetail.calculation}</span></>}</span>
                <span style={{
                fontFamily: F.sans,
                fontSize: 12,
                fontWeight: 600,
                color: "rgba(255,255,255,.72)"
              }}>{eur(baseCost)}</span>
              </div>
              {/* Hand to Hand: volantini stimati come intervallo, spostamento fuori Milano senza importo. */}
              {h2hDetail && <div style={{ fontFamily: F.sans, fontSize: 11, color: "rgba(255,255,255,.42)", lineHeight: 1.5, paddingBottom: 5, borderBottom: "1px solid rgba(255,255,255,.04)" }}>
                Volantini stimati: circa {formatFlyersRange(h2hDetail.flyersRange)}, secondo luogo e orario.{h2hDetail.travelNote ? ` ${h2hDetail.travelNote}: il totale non lo comprende.` : ""}
              </div>}
              {serviceExtras.map(({
              l,
              v,
              c
            }) => <div key={l} className="vp-step4-price-row" style={{
              display: "flex",
              justifyContent: "space-between",
              paddingBottom: 5,
              borderBottom: "1px solid rgba(255,255,255,.04)"
            }}>
                  <span style={{
                fontFamily: F.sans,
                fontSize: 11,
                color: "rgba(255,255,255,.42)"
              }}>{l}</span>
                  <span style={{
                fontFamily: F.sans,
                fontSize: 11,
                fontWeight: 600,
                color: c
              }}>{v}</span>
                </div>)}
              {disc > 0 && <div className="vp-step4-price-row" style={{
              display: "flex",
              justifyContent: "space-between",
              paddingBottom: 5,
              borderBottom: "1px solid rgba(255,255,255,.04)"
            }}>
                  <span style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontFamily: F.sans,
                fontSize: 11,
                color: C.green
              }}><Step1Icon name="link" size={11} color={C.green} /> Smart Pairing -{disc}%</span>
                  <span style={{
                fontFamily: F.sans,
                fontSize: 11,
                fontWeight: 600,
                color: C.green
              }}>-{eur(smartPairingDiscount)}</span>
                </div>}
              {data.urgency === "urgent" && <div className="vp-step4-price-row" style={{
              display: "flex",
              justifyContent: "space-between",
              paddingBottom: 5,
              borderBottom: "1px solid rgba(255,255,255,.04)"
            }}>
                  <span style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontFamily: F.sans,
                fontSize: 11,
                color: C.red
              }}><Step1Icon name="lightning" size={11} color={C.red} /> Urgenza +{urgencySurchargePctLabel}%</span>
                  <span style={{
                fontFamily: F.sans,
                fontSize: 11,
                fontWeight: 600,
                color: C.red
              }}>+{eur(urgSurch)}</span>
                </div>}
              {subDiscPct > 0 && <div className="vp-step4-price-row" style={{
              display: "flex",
              justifyContent: "space-between",
              paddingBottom: 5,
              borderBottom: "1px solid rgba(255,255,255,.04)"
            }}>
                  <span style={{
                fontFamily: F.sans,
                fontSize: 11,
                color: C.green
              }}>Piano -{subDiscPct}%</span>
                  <span style={{
                fontFamily: F.sans,
                fontSize: 11,
                fontWeight: 600,
                color: C.green
              }}>-{eur(planDiscountAmount)}</span>
                </div>}
            </div>

      {/* Riepilogo prezzi (ticket §3): Distribuzione / Stampa / Grafica / Extra / Totale.
          Stampa e Grafica sono SEMPRE mostrate, anche se non incluse. */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 12, paddingTop: 8, borderTop: "1px dashed rgba(255,255,255,.1)" }}>
              {row5("Distribuzione", eur(total))}
              {row5("Stampa", stampaLabel, { dim: !printingSelected })}
              {row5("Grafica", graficaLabel, { dim: !(artworkRequired && artworkSelected) })}
              {row5("Extra", extrasSubtotal > 0 ? eur(extrasSubtotal) : "—", { dim: extrasSubtotal <= 0 })}
              {row5("Totale", eur(displayTotal), { strong: true })}
            </div>

      {/* Investment box */}
            <div style={{
            background: "linear-gradient(135deg, rgba(232,87,26,0.15) 0%, rgba(99,102,241,0.1) 100%)",
            borderRadius: 16,
            padding: "18px 16px",
            border: "2px solid #E8571A",
            marginBottom: 16,
            boxShadow: "0 6px 24px rgba(232,87,26,0.25)"
          }}>
              <div style={{
              fontFamily: F.sans,
              fontSize: 10,
              fontWeight: 800,
              color: "rgba(255,255,255,.5)",
              textTransform: "uppercase",
              letterSpacing: ".1em",
              marginBottom: 8
            }}>
                {isQuick ? "Stima investimento" : "Il tuo investimento"}
              </div>
              <div className="vp-step4-price-row" style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              marginBottom: 10
            }}>
                <span style={{
                fontFamily: F.sans,
                fontSize: 12,
                color: "rgba(255,255,255,.55)"
              }}>{isQuick ? "Stima totale" : "Totale"}</span>
                <span className="vp-step4-investment-total" style={{
                fontFamily: F.serif,
                fontSize: 38,
                fontWeight: 900,
                color: "#E8571A",
                letterSpacing: "-1.5px",
                lineHeight: 1
              }}>{eur(displayTotal)}</span>
              </div>
              <div style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              paddingTop: 10,
              borderTop: "1px solid rgba(255,255,255,0.08)"
            }}>
                <div className="vp-step4-price-row" style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline"
              }}>
                  <span style={{
                  fontFamily: F.sans,
                  fontSize: 11,
                  color: "rgba(255,255,255,.42)"
                }}>{h2hDetail ? "Prezzo all'ora per operatore" : "Costo distribuzione per 1.000 volantini (stampa esclusa)"}</span>
                  <span style={{
                  fontFamily: F.sans,
                  fontSize: 12,
                  fontWeight: 700,
                  color: "rgba(255,255,255,.75)"
                }}>
                    {h2hDetail ? eur(h2hDetail.rate) : flyerQty > 0 ? eur(total / flyerQty * 1000) : "—"}
                  </span>
                </div>
                {svcType === "d2d" && (kpis.families ?? totF) > 0 && <div className="vp-step4-price-row" style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline"
              }}>
                    <span style={{
                  fontFamily: F.sans,
                  fontSize: 11,
                  color: "rgba(255,255,255,.42)"
                }}>Costo per famiglia stimata nell'area {isMultiZoneQuote ? '(unica)' : ''}</span>
                    <span style={{
                  fontFamily: F.sans,
                  fontSize: 12,
                  fontWeight: 700,
                  color: "rgba(255,255,255,.75)"
                }}>
                      {eur(total / (kpis.families ?? totF))}
                    </span>
                  </div>}
                <div className="vp-step4-price-row" style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline"
              }}>
                  <span style={{
                  fontFamily: F.sans,
                  fontSize: 11,
                  color: "rgba(255,255,255,.42)"
                }}>IVA {vatSummary?.ratePct ?? 22}% (esclusa)</span>
                  <span style={{
                  fontFamily: F.sans,
                  fontSize: 11,
                  fontWeight: 600,
                  color: "rgba(255,255,255,.5)"
                }}>+{eur(vatSummary ? vatSummary.vatAmount : total * 0.22)}</span>
                </div>
                {vatSummary && row5("Totale IVA inclusa", eur(vatSummary.gross), { strong: true })}
              </div>
            </div>

      {/* P1 STAMPA SEPARATA: stima indicativa mostrata separata dal
                totale distribuzione, mai sommata prima della conferma
                tipografia (vedi metadata.printing.status). */}
            {printingExtra && <div style={{
            background: "rgba(255,255,255,.04)",
            borderRadius: 12,
            padding: "12px 16px",
            border: "1px dashed rgba(255,255,255,.15)",
            marginBottom: 16,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10
          }}>
                <div>
                  <div style={{
                fontFamily: F.sans,
                fontSize: 11,
                fontWeight: 700,
                color: "rgba(255,255,255,.7)"
              }}>Stampa indicativa</div>
                  <div style={{
                fontFamily: F.sans,
                fontSize: 10,
                color: "rgba(255,255,255,.4)",
                marginTop: 2
              }}>{printPriceKnown ? "Stampa indicativa — da confermare in tipografia" : "Configurazione da verificare con VolantiniPro"}</div>
                </div>
                <span style={{
                fontFamily: F.sans,
                fontSize: 18,
                fontWeight: 800,
                color: "rgba(255,255,255,.75)"
              }}>{printPriceKnown ? `~${eur(printingEstimatedPrice)}` : "Da verificare"}</span>
              </div>}
    </div>
  );
}
