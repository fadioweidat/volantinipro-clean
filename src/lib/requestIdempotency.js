// Chiave di idempotenza per i submit pubblici (P2, 2026-11-30).
//
// La chiave nasce al primo click e resta la stessa per ogni "Riprova" della
// STESSA richiesta: il server (submit-campaign-request,
// send-consultation-request) la salva con la riga e, se la riceve di nuovo,
// restituisce la richiesta già salvata. Se il cliente cambia i dati (comuni,
// quantità, importo, email…) la firma cambia e nasce una chiave nuova, così una
// richiesta diversa non viene confusa con quella precedente.

function randomKey() {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    // fallback sotto
  }
  const rnd = () => Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}-${rnd()}-${rnd()}-${rnd()}`;
}

/** Firma stabile: solo i campi che identificano la richiesta, nell'ordine dato. */
export function requestSignature(parts) {
  try {
    return JSON.stringify(parts);
  } catch {
    return String(Date.now());
  }
}

/** Firma di un payload per submit-campaign-request (stessi campi del fingerprint server). */
export function campaignRequestSignature(payload) {
  const zones = Array.isArray(payload?.campaignZones)
    ? payload.campaignZones.map((z) => `${z?.municipality ?? ""}:${z?.quantity ?? ""}`)
    : [];
  return requestSignature([
    String(payload?.client_email || "").trim().toLowerCase(),
    payload?.client_name || "",
    payload?.service_type || "",
    payload?.city_name || "",
    payload?.flyer_quantity ?? null,
    payload?.total_amount ?? null,
    payload?.metadata?.request_stage || "",
    zones,
  ]);
}

/**
 * Crea un contenitore di chiave. keyFor(firma) restituisce sempre la stessa
 * chiave finché la firma non cambia; reset() dopo un salvataggio riuscito.
 */
export function createRequestKeyStore() {
  let current = null;
  return {
    keyFor(signature) {
      if (!current || current.signature !== signature) current = { signature, key: randomKey() };
      return current.key;
    },
    reset() {
      current = null;
    },
  };
}
