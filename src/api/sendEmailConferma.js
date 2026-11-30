// Notifica "pagamento ricevuto": solo Admin, con il token della sessione. Il server
// legge destinatario e dati dalla campagna.
export async function sendPaymentReceivedEmail({ campaignId, accessToken }) {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey || !accessToken) return;
  await fetch(`${url}/functions/v1/send-email-conferma`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ type: "pagamento_ricevuto", campaign_id: campaignId }),
  });
}

// Le email di preventivo (admin + cliente) NON partono piu' dal browser
// (P2, 2026-11-30): le invia send-email-conferma una sola volta, chiamata dal
// database quando la richiesta viene salvata in campaigns.
