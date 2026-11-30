import React, { useEffect, useState } from "react";
import { Step1Icon } from "../../../../components/Step1Icon.jsx";
import { C, F } from "../../../../lib/constants.js";
import { buildInfoWhatsAppUrl, buildInfoMailtoUrl } from "../../../../lib/contactConfig.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOAST_MS = 8000;

// "Invia preventivo via email" (P2, 2026-11-30): la richiesta viene prima
// registrata (submit-campaign-request, request_stage "preventivo_inviato") e
// le email le invia il server dalla riga salvata, come per "Conferma e avvia".
// Il browser non chiama piu' direttamente l'invio email.
export function Step4SendQuoteEmail({ onSendQuoteRequest, clientForm, setClientForm, handleDownloadPdf, pdfBusy, compact, col }) {
  // idle -> asking (mancano nome/email) -> sending -> sent | error
  const [status, setStatus] = useState("idle");
  const [inlineEmail, setInlineEmail] = useState("");
  const [inlineName, setInlineName] = useState("");
  const [savedId, setSavedId] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  useEffect(() => {
    if (!toastVisible) return undefined;
    const t = setTimeout(() => setToastVisible(false), TOAST_MS);
    return () => clearTimeout(t);
  }, [toastVisible]);

  async function doSend(nome, email) {
    if (typeof onSendQuoteRequest !== "function") return;
    setStatus("sending");
    setErrorMessage("");
    const res = await onSendQuoteRequest({ nome, email });
    if (res?.ok && res.id) {
      setSavedId(res.id);
      setStatus("sent");
      setToastVisible(true);
    } else {
      setErrorMessage(res?.message || "Non siamo riusciti a registrare la richiesta.");
      setStatus("error");
    }
  }

  function currentName() {
    return String(clientForm?.nome || "").trim();
  }

  function handleClick() {
    // Niente doppio invio: ne' durante l'invio ne' dopo una richiesta gia' registrata.
    if (status === "sending" || status === "sent") return;
    const email = String(clientForm?.email || "").trim();
    const nome = currentName();
    if (EMAIL_RE.test(email) && nome.length >= 2) {
      doSend(nome, email);
      return;
    }
    setInlineEmail(email);
    setInlineName(nome);
    setStatus("asking");
  }

  const inlineValid = EMAIL_RE.test(inlineEmail.trim()) && inlineName.trim().length >= 2;

  function handleInlineConfirm() {
    if (!inlineValid) return;
    const email = inlineEmail.trim();
    const nome = inlineName.trim();
    if (typeof setClientForm === "function") setClientForm((prev) => ({ ...prev, email, nome }));
    doSend(nome, email);
  }

  const buttonStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    width: compact ? "100%" : undefined,
    padding: compact ? "10px" : "12px",
    borderRadius: compact ? 9 : 10,
    border: "1px solid rgba(46,204,138,.25)",
    background: "rgba(46,204,138,.07)",
    color: C.green,
    fontFamily: F.sans,
    fontSize: 13,
    fontWeight: 700,
    cursor: status === "sending" ? "wait" : "pointer",
  };

  const inputStyle = { flex: 1, minWidth: 0, padding: "9px 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.15)", background: "rgba(0,0,0,0.2)", color: C.white, fontFamily: F.sans, fontSize: 12 };

  const whatsappUrl = buildInfoWhatsAppUrl();
  const mailtoUrl = buildInfoMailtoUrl();

  return (
    <div>
      <button type="button" className="btn" onClick={handleClick} disabled={status === "sending" || status === "sent"} style={buttonStyle}>
        {status === "sending" ? "Invio…" : status === "sent" ? "✓ Richiesta registrata" : status === "error" ? "Riprova" : (
          <><Step1Icon name="mail" size={15} color={C.green} /> Invia preventivo via email</>
        )}
      </button>

      {status === "asking" && (
        <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
          {currentName().length < 2 && (
            <input
              type="text"
              placeholder="Nome e cognome"
              value={inlineName}
              onChange={(e) => setInlineName(e.target.value)}
              style={inputStyle}
            />
          )}
          <div style={{ display: "flex", gap: 6 }}>
            <input
              type="email"
              placeholder="La tua email"
              value={inlineEmail}
              onChange={(e) => setInlineEmail(e.target.value)}
              style={inputStyle}
            />
            <button type="button" className="btn" onClick={handleInlineConfirm} disabled={!inlineValid} style={{ padding: "9px 14px", borderRadius: 8, border: "none", background: C.green, color: "#080F1E", fontFamily: F.sans, fontSize: 12, fontWeight: 800, cursor: inlineValid ? "pointer" : "not-allowed" }}>
              Invia
            </button>
          </div>
        </div>
      )}

      {status === "sent" && savedId && (
        <div role="status" style={{ fontFamily: F.sans, fontSize: 12, color: C.green, textAlign: "center", marginTop: 6, lineHeight: 1.45 }}>
          Richiesta registrata (ID {savedId}). L’email con il riepilogo arriva entro pochi minuti.
        </div>
      )}

      {toastVisible && savedId && (
        <div
          role="status"
          aria-live="polite"
          style={{ position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)", zIndex: 9999, maxWidth: "calc(100vw - 32px)", padding: "12px 16px", borderRadius: 12, background: "#0F2A1E", border: "1px solid rgba(46,204,138,.45)", boxShadow: "0 10px 30px rgba(0,0,0,.4)", color: C.white, fontFamily: F.sans, fontSize: 13, lineHeight: 1.45 }}
        >
          <b style={{ color: C.green }}>✓ Preventivo registrato.</b> ID {savedId} — ti abbiamo inviato l’email di conferma.
        </div>
      )}

      {status === "error" && (
        <div role="alert" style={{ marginTop: 8, padding: "10px 12px", borderRadius: 9, background: "rgba(239,68,68,.1)", border: "1px solid rgba(239,68,68,.3)" }}>
          <div style={{ fontFamily: F.sans, fontSize: 11, color: "#EF4444", lineHeight: 1.45, marginBottom: 8 }}>
            {errorMessage} Puoi comunque scaricare il PDF oppure contattarci.
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button type="button" className="btn" onClick={handleDownloadPdf} disabled={pdfBusy} style={{ padding: "7px 10px", borderRadius: 7, border: `1px solid ${col}40`, background: `${col}0e`, color: col, fontFamily: F.sans, fontSize: 11, fontWeight: 700, cursor: pdfBusy ? "wait" : "pointer" }}>
              Scarica PDF
            </button>
            {whatsappUrl && (
              <a href={whatsappUrl} target="_blank" rel="noreferrer" style={{ padding: "7px 10px", borderRadius: 7, border: "1px solid rgba(46,204,138,.3)", background: "rgba(46,204,138,.08)", color: C.green, fontFamily: F.sans, fontSize: 11, fontWeight: 700, textDecoration: "none" }}>
                WhatsApp
              </a>
            )}
            <a href={mailtoUrl} style={{ padding: "7px 10px", borderRadius: 7, border: "1px solid rgba(56,189,248,.3)", background: "rgba(56,189,248,.08)", color: "#38BDF8", fontFamily: F.sans, fontSize: 11, fontWeight: 700, textDecoration: "none" }}>
              Email
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
