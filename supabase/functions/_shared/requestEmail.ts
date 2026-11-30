// Email "richiesta ricevuta" (cliente) e "nuova richiesta" (admin) costruite
// lato server da una riga di public.campaigns riletta con il service role.
// Nessun dato arriva dal browser: il webhook passa solo l'id.
// NESSUN calcolo di prezzo: il totale e' quello salvato con la richiesta;
// se manca (Business "Su progetto") non viene mai inventato.

import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_DISPLAY } from "./quoteEmail.ts";

export const ON_PROJECT_EMAIL_TEXT = "Preventivo su progetto: ti contattiamo noi";
export const CUSTOMER_FOLLOW_UP_TEXT = "Ti contattiamo entro 24 ore lavorative per confermare date e modalità di pagamento.";

const SERVICE_LABEL: Record<string, string> = {
  d2d: "Door to Door",
  h2h: "Hand to Hand",
  b2b: "Business Distribution",
  business: "Business Distribution",
};

const STAGE_LABEL: Record<string, string> = {
  preventivo_rapido: "Preventivo rapido",
  conferma_avvio: "Conferma e avvia la campagna (configuratore guidato)",
  preventivo_inviato: "Preventivo inviato via email (configuratore guidato)",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type CampaignRequestRow = {
  id: string;
  title?: string | null;
  service_type?: string | null;
  status?: string | null;
  source?: string | null;
  city?: string | null;
  quantity?: number | null;
  total_amount?: number | null;
  start_date?: string | null;
  end_date?: string | null;
  client_name?: string | null;
  client_email?: string | null;
  client_phone?: string | null;
  created_at?: string | null;
  metadata?: Record<string, any> | null;
};

export type RequestSummary = {
  id: string;
  stage: string | null;
  stageLabel: string | null;
  serviceLabel: string;
  zones: string[];
  quantity: number | null;
  total: number | null;
  onProject: boolean;
  clientName: string;
  clientEmail: string | null;
  clientPhone: string | null;
  companyName: string | null;
  format: string | null;
  material: string | null;
  timing: string | null;
  extras: string[];
  startDate: string | null;
  endDate: string | null;
  createdAt: string | null;
};

function str(v: unknown, max = 200): string {
  return String(v == null ? "" : v).trim().slice(0, max);
}

function finiteNumber(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function esc(v: unknown): string {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function eur(n: number): string {
  return `€${n.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function uniqueNames(list: unknown[]): string[] {
  const out: string[] = [];
  for (const item of list) {
    const name = str(typeof item === "string" ? item : (item as any)?.municipality ?? (item as any)?.zone_name ?? (item as any)?.name, 120);
    if (name && !out.includes(name)) out.push(name);
    if (out.length >= 30) break;
  }
  return out;
}

export function summarizeCampaignRequest(row: CampaignRequestRow): RequestSummary {
  const m = (row.metadata && typeof row.metadata === "object") ? row.metadata : {};
  const zones = Array.isArray(m.campaign_zones) && m.campaign_zones.length
    ? uniqueNames(m.campaign_zones)
    : Array.isArray(m.comuni) && m.comuni.length
      ? uniqueNames(m.comuni)
      : Array.isArray(m.selected_comuni) && m.selected_comuni.length
        ? uniqueNames(m.selected_comuni)
        : uniqueNames([row.city || m.zona || ""]);

  const onProject = m.pricing_mode === "on_project";
  // Totale mostrato al cliente: metadata.grand_total (Step4: distribuzione +
  // stampa/grafica; Rapido: uguale a total_amount), altrimenti total_amount.
  const total = onProject ? null : (finiteNumber(m.grand_total) ?? finiteNumber(row.total_amount));

  const rawService = str(row.service_type, 60);
  const serviceLabel = str(m.servizio, 80) || SERVICE_LABEL[rawService] || rawService || "Distribuzione volantini";
  const stage = str(m.request_stage, 40) || null;

  const extrasSource = Array.isArray(m.servizi_extra) ? m.servizi_extra : [];
  const extras = extrasSource
    .map((e: any) => str(typeof e === "string" ? e : e?.label, 80))
    .filter(Boolean)
    .slice(0, 20);

  const email = str(row.client_email, 160).toLowerCase();

  return {
    id: str(row.id, 64),
    stage,
    stageLabel: stage ? (STAGE_LABEL[stage] || stage) : null,
    serviceLabel,
    zones,
    quantity: finiteNumber(row.quantity),
    total: total != null && total >= 0 ? total : null,
    onProject: onProject || total == null,
    clientName: str(row.client_name, 100) || "Cliente",
    clientEmail: EMAIL_RE.test(email) ? email : null,
    clientPhone: str(row.client_phone, 40) || null,
    companyName: str(m.company_name, 100) || null,
    format: str(m.formato, 40) || null,
    material: str(m.materiale, 60) || null,
    timing: str(m.timing, 80) || null,
    extras,
    startDate: str(row.start_date, 30) || null,
    endDate: str(row.end_date, 30) || null,
    createdAt: str(row.created_at, 40) || null,
  };
}

function totalText(s: RequestSummary): string {
  return s.onProject || s.total == null ? ON_PROJECT_EMAIL_TEXT : `${eur(s.total)} + IVA`;
}

function zonesText(s: RequestSummary): string {
  return s.zones.length ? s.zones.join(", ") : "Da definire";
}

function quantityText(s: RequestSummary): string {
  return s.quantity != null && s.quantity > 0 ? `${s.quantity.toLocaleString("it-IT")} volantini` : "Da definire";
}

/** Email al cliente: conferma di ricezione. Nessun dato di pagamento. */
export function buildRequestCustomerEmail(s: RequestSummary, siteUrl: string): { subject: string; html: string; text: string } {
  const subject = `VolantiniPro — Richiesta ricevuta (ID ${s.id})`;
  const rows: Array<[string, string]> = [
    ["ID richiesta", s.id],
    ["Servizio", s.serviceLabel],
    ["Zone", zonesText(s)],
    ["Quantità", quantityText(s)],
    ["Totale", totalText(s)],
  ];
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#1e293b;padding:20px;background:#f8fafc;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;">
    <h2 style="color:#0f172a;margin-top:0;font-size:20px;">Ciao ${esc(s.clientName)},</h2>
    <p style="color:#475569;margin-bottom:18px;">abbiamo ricevuto la tua richiesta.</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:18px;">
${rows.map(([k, v]) => `      <tr><td style="padding:6px 0;color:#64748b;width:120px;">${esc(k)}</td><td style="padding:6px 0;color:#0f172a;"><strong>${esc(v)}</strong></td></tr>`).join("\n")}
    </table>
    <p style="color:#0f172a;font-size:14px;margin-bottom:8px;"><strong>${esc(CUSTOMER_FOLLOW_UP_TEXT)}</strong></p>
    <p style="color:#475569;font-size:14px;margin-bottom:20px;">Per qualsiasi domanda: telefono ${esc(SUPPORT_WHATSAPP_DISPLAY)} · <a href="mailto:${esc(SUPPORT_EMAIL)}" style="color:#e8571a;text-decoration:none;">${esc(SUPPORT_EMAIL)}</a></p>
    <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
    <p style="color:#64748b;font-size:13px;margin:0;"><strong>VolantiniPro</strong><br><a href="${esc(siteUrl)}" style="color:#64748b;text-decoration:none;">${esc(siteUrl.replace(/^https?:\/\//, ""))}</a></p>
  </div>
</body>
</html>`;
  const text = [
    `Ciao ${s.clientName},`,
    "",
    "abbiamo ricevuto la tua richiesta.",
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    CUSTOMER_FOLLOW_UP_TEXT,
    `Telefono: ${SUPPORT_WHATSAPP_DISPLAY} · Email: ${SUPPORT_EMAIL}`,
    "",
    "VolantiniPro",
  ].join("\n");
  return { subject, html, text };
}

/** Email interna all'admin: tutti i dati, contatti del cliente in evidenza. */
export function buildRequestAdminEmail(s: RequestSummary, siteUrl: string): { subject: string; html: string; text: string } {
  const subject = `Nuova richiesta VolantiniPro — ${s.clientName} — ${zonesText(s)} — ${s.onProject ? "su progetto" : totalText(s)}`.slice(0, 240);
  const adminUrl = `${siteUrl.replace(/\/+$/, "")}/admin/clients-quotes`;
  const rows: Array<[string, string]> = [
    ["ID richiesta", s.id],
    ...(s.stageLabel ? [["Tipo richiesta", s.stageLabel] as [string, string]] : []),
    ["Servizio", s.serviceLabel],
    ["Zone", zonesText(s)],
    ["Quantità", quantityText(s)],
    ["Totale", totalText(s)],
    ...(s.format ? [["Formato", s.format] as [string, string]] : []),
    ...(s.material ? [["Materiale", s.material] as [string, string]] : []),
    ...(s.timing ? [["Tempistica", s.timing] as [string, string]] : []),
    ...(s.startDate || s.endDate ? [["Periodo", `${s.startDate || "?"} → ${s.endDate || "?"}`] as [string, string]] : []),
    ["Extra", s.extras.length ? s.extras.join(", ") : "Nessuno"],
    ...(s.companyName ? [["Azienda", s.companyName] as [string, string]] : []),
    ...(s.createdAt ? [["Ricevuta il", s.createdAt] as [string, string]] : []),
  ];
  const phone = s.clientPhone || "Non indicato";
  const email = s.clientEmail || "Non indicata";
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#1e293b;padding:20px;background:#f8fafc;">
  <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;">
    <h2 style="color:#0f172a;margin-top:0;font-size:20px;">Nuova richiesta ricevuta</h2>
    <div style="background:#fff7ed;border:2px solid #e8571a;border-radius:10px;padding:14px 16px;margin-bottom:18px;">
      <div style="font-size:16px;color:#0f172a;margin-bottom:6px;"><strong>${esc(s.clientName)}</strong></div>
      <div style="font-size:18px;"><strong>Tel: ${s.clientPhone ? `<a href="tel:${esc(s.clientPhone.replace(/[^\d+]/g, ""))}" style="color:#e8571a;text-decoration:none;">${esc(phone)}</a>` : esc(phone)}</strong></div>
      <div style="font-size:18px;"><strong>Email: ${s.clientEmail ? `<a href="mailto:${esc(email)}" style="color:#e8571a;text-decoration:none;">${esc(email)}</a>` : esc(email)}</strong></div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;">
${rows.map(([k, v]) => `      <tr><td style="padding:6px 0;color:#64748b;width:140px;">${esc(k)}</td><td style="padding:6px 0;color:#0f172a;">${esc(v)}</td></tr>`).join("\n")}
    </table>
    <div style="text-align:center;"><a href="${esc(adminUrl)}" style="display:inline-block;padding:12px 24px;border-radius:8px;background:#e8571a;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;">Apri richiesta in Admin</a></div>
  </div>
</body>
</html>`;
  const text = [
    "Nuova richiesta ricevuta.",
    "",
    `Cliente: ${s.clientName}`,
    `TELEFONO: ${phone}`,
    `EMAIL: ${email}`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `Apri richiesta in Admin: ${adminUrl}`,
  ].join("\n");
  return { subject, html, text };
}
