// Limite client per ogni submit pubblico (Preventivo Rapido, Step 4 "Conferma",
// Step 4 "Invia preventivo via email", consulente). Prima il Rapido non aveva
// alcun limite e restava su "Invio in corso…" oltre 70 s. Dopo 10 s si avvisa
// che sta richiedendo più del solito; a 20 s l'attesa si ferma con un messaggio
// chiaro e "Riprova". Il riprova è sicuro: ogni richiesta porta una chiave di
// idempotenza (client_request_id) creata al primo click, e il server restituisce
// la richiesta già salvata invece di crearne una seconda.
export const CAMPAIGN_SAVE_SLOW_NOTICE_MS = 10000;
export const CAMPAIGN_SAVE_TIMEOUT_MS = 20000;
export const CAMPAIGN_SAVE_TIMEOUT_CODE = "campaign_save_timeout";
export const CAMPAIGN_SAVE_SLOW_MESSAGE = "Il salvataggio sta richiedendo più del solito. Non chiudere la pagina.";
export const CAMPAIGN_SAVE_TIMEOUT_MESSAGE = "Il server non ha risposto entro 20 secondi. La richiesta potrebbe essere comunque arrivata: premi «Riprova». Se era già stata salvata non verrà duplicata.";

export function withCampaignSaveTimeout(promise, ms = CAMPAIGN_SAVE_TIMEOUT_MS) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(CAMPAIGN_SAVE_TIMEOUT_MESSAGE);
      err.code = CAMPAIGN_SAVE_TIMEOUT_CODE;
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function isCampaignSaveTimeout(err) {
  return err?.code === CAMPAIGN_SAVE_TIMEOUT_CODE;
}
