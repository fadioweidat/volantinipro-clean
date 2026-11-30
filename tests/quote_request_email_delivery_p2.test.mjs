// P2 (2026-11-30) — invio email lato server una sola volta per richiesta,
// idempotenza dei submit pubblici, conferma al cliente del consulente.
// Esegue le Edge Functions reali (index.ts) in Node con un database in memoria.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { webcrypto } from "node:crypto";

import { summarizeCampaignRequest, buildRequestCustomerEmail, buildRequestAdminEmail, ON_PROJECT_EMAIL_TEXT } from "../supabase/functions/_shared/requestEmail.ts";
import * as quoteEmail from "../supabase/functions/_shared/quoteEmail.ts";
import * as consultationEmail from "../supabase/functions/_shared/consultationRequestEmail.ts";
import { campaignRequestSignature, createRequestKeyStore, requestSignature } from "../src/lib/requestIdempotency.js";

const SITE = "https://www.volantinipro.it";
const SECRET = "test-webhook-secret-0123456789";
const ID = "11111111-2222-4333-8444-555555555555";

function loadFunction(relPath) {
  const source = fs.readFileSync(new URL(`../${relPath}`, import.meta.url), "utf8");
  const stripped = source.replace(/^import\s[\s\S]*?;\s*$/gm, "");
  return ts.transpileModule(stripped, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
}

// --- database in memoria con le sole operazioni usate dalle funzioni -------
function makeDb(seed = {}, hooks = {}) {
  const tables = Object.fromEntries(Object.entries(seed).map(([k, v]) => [k, v.map((r) => ({ ...r }))]));
  const log = [];
  const idem = new Map();
  let seq = 0;

  function match(row, filters) {
    return filters.every(([op, col, val]) => {
      const cur = col.includes("->>") ? row.metadata?.[col.split("->>")[1]] : row[col];
      if (op === "eq") return cur === val;
      if (op === "is") return (cur ?? null) === val;
      return true;
    });
  }

  async function exec(q) {
    const rows = tables[q.table] || (tables[q.table] = []);
    log.push({ table: q.table, op: q.op, payload: q.payload, filters: q.filters });
    if (q.op === "insert") {
      const hookErr = hooks.insertError?.(q.table, q.payload[0]);
      if (hookErr) return { data: null, error: hookErr };
      const row = { id: q.payload[0].id || `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`, ...q.payload[0] };
      if (row.client_request_id && rows.some((r) => r.client_request_id === row.client_request_id)) {
        return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint" } };
      }
      rows.push(row);
      return { data: { ...row }, error: null };
    }
    if (q.op === "update") {
      rows.filter((r) => match(r, q.filters)).forEach((r) => Object.assign(r, q.payload));
      return { data: null, error: null };
    }
    if (q.op === "delete") {
      tables[q.table] = rows.filter((r) => !match(r, q.filters));
      return { data: null, error: null };
    }
    const found = rows.filter((r) => match(r, q.filters));
    return { data: found[0] ? { ...found[0], campaign_zones: [] } : null, error: null };
  }

  const client = {
    auth: { getUser: async () => ({ data: {}, error: null }) },
    from(table) {
      const q = { table, op: "select", filters: [], payload: null };
      const api = {
        select() { return api; },
        insert(r) { q.op = "insert"; q.payload = r; return api; },
        update(r) { q.op = "update"; q.payload = r; return api; },
        delete() { q.op = "delete"; return api; },
        eq(c, v) { q.filters.push(["eq", c, v]); return api; },
        is(c, v) { q.filters.push(["is", c, v]); return api; },
        gte() { return api; }, order() { return api; }, limit() { return api; },
        maybeSingle: () => exec(q), single: () => exec(q),
        then(res, rej) { return exec(q).then(res, rej); },
      };
      return api;
    },
    async rpc(name, args) {
      log.push({ rpc: name, args });
      if (name === "check_idempotency_and_mark") {
        const cur = idem.get(args.p_idempotency_key);
        if (cur === "sent") return { data: { action: "dedup" }, error: null };
        if (cur === "pending") return { data: { action: "in_progress" }, error: null };
        idem.set(args.p_idempotency_key, "pending");
        return { data: { action: "proceed" }, error: null };
      }
      if (name === "mark_idempotency_result") {
        idem.set(args.p_idempotency_key, args.p_status);
        return { data: null, error: null };
      }
      if (name === "consume_edge_rate_limit") return { data: { allowed: true }, error: null };
      return { data: null, error: null };
    },
  };
  return { client, tables, log, idem };
}

function runHandler(js, { db, sent, env = {}, failSend = null, extraGlobals = {} }) {
  let handler;
  const errors = [];
  const logs = [];
  vm.runInNewContext(js, {
    serve: (fn) => { handler = fn; },
    createClient: () => db.client,
    Deno: { env: { get: (k) => (k in env ? env[k] : ({ SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "srk", SITE_URL: SITE })[k]) } },
    sendTransactionalEmail: async (input) => {
      sent.push(input);
      if (failSend && failSend(input)) return { ok: false, code: "RESEND_ERROR" };
      return { ok: true, id: `msg-${sent.length}` };
    },
    ...extraGlobals,
    Request, Response, TextEncoder, crypto: webcrypto, Date, JSON, Math, Number, String, Object, Array, Promise, RegExp, Map, Uint8Array,
    setTimeout, clearTimeout,
    console: { error: (...a) => errors.push(a), log: (...a) => logs.push(a), warn() {}, info() {} },
  });
  return { handler, errors, logs };
}

// ---------------------------------------------------------------------------
// 1. Template email (puri)
// ---------------------------------------------------------------------------
const rapidoRow = {
  id: ID, service_type: "d2d", source: "quote_requests", city: "Milano", quantity: 20000, total_amount: 770,
  client_name: "Mario Rossi", client_email: "mario@example.com", client_phone: "+39 333 1234567",
  metadata: { servizio: "Door to Door", grand_total: 770, comuni: ["Milano"], campaign_zones: [{ municipality: "Milano", quantity: 20000 }], formato: "A5", request_stage: "preventivo_rapido" },
};
const businessRow = {
  id: ID, service_type: "business", source: "quote_requests", city: "Bresso", quantity: 0, total_amount: null,
  client_name: "Ditta Srl", client_email: "ditta@example.com", client_phone: null,
  metadata: { pricing_mode: "on_project", grand_total: null, request_stage: "conferma_avvio" },
};

test("email cliente: ID, riepilogo, totale + IVA, 24 ore lavorative, telefono; nessun dato di pagamento", () => {
  const { subject, html, text } = buildRequestCustomerEmail(summarizeCampaignRequest(rapidoRow), SITE);
  assert.match(subject, new RegExp(ID));
  for (const body of [html, text]) {
    assert.match(body, new RegExp(ID));
    assert.match(body, /Door to Door/);
    assert.match(body, /Milano/);
    assert.match(body, /20\.000 volantini/);
    assert.match(body, /770,00 \+ IVA/);
    assert.match(body, /Ti contattiamo entro 24 ore lavorative per confermare date e modalità di pagamento\./);
    assert.match(body, /351 767 3737/);
    assert.doesNotMatch(body, /IBAN|IT60|bonifico|causale|Srl/i);
  }
});

test("Business su progetto: totale nullo accettato, mai un importo inventato", () => {
  const s = summarizeCampaignRequest(businessRow);
  assert.equal(s.total, null);
  assert.equal(s.onProject, true);
  const customer = buildRequestCustomerEmail(s, SITE);
  const admin = buildRequestAdminEmail(s, SITE);
  for (const body of [customer.html, customer.text, admin.html, admin.text]) {
    assert.match(body, new RegExp(ON_PROJECT_EMAIL_TEXT));
    assert.doesNotMatch(body, /€\s?0|0,00/);
  }
});

test("email admin: tutti i dati, telefono ed email del cliente in evidenza, escape HTML", () => {
  const s = summarizeCampaignRequest({ ...rapidoRow, client_name: "<script>x</script>" });
  const { html, text } = buildRequestAdminEmail(s, SITE);
  assert.match(html, /Tel: <a href="tel:\+393331234567"/);
  assert.match(html, /Email: <a href="mailto:mario@example\.com"/);
  assert.match(text, /TELEFONO: \+39 333 1234567/);
  assert.match(text, /EMAIL: mario@example\.com/);
  assert.match(html, /Preventivo rapido/);
  assert.match(html, /A5/);
  assert.doesNotMatch(html, /<script>x<\/script>/);
});

// ---------------------------------------------------------------------------
// 2. send-email-conferma: webhook dal database
// ---------------------------------------------------------------------------
const emailJs = loadFunction("supabase/functions/send-email-conferma/index.ts");
const emailGlobals = { ...quoteEmail, summarizeCampaignRequest, buildRequestAdminEmail, buildRequestCustomerEmail };

function webhookRequest(id = ID, secret = SECRET) {
  return new Request("https://example.invalid/send-email-conferma", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-quote-webhook-secret": secret },
    body: JSON.stringify({ type: "INSERT", table: "campaigns", schema: "public", record: { id } }),
  });
}

test("webhook: secret errato -> 403, nessun invio", async () => {
  const db = makeDb({ campaigns: [rapidoRow] });
  const sent = [];
  const { handler } = runHandler(emailJs, { db, sent, env: { QUOTE_EMAIL_WEBHOOK_SECRET: SECRET }, extraGlobals: emailGlobals });
  const res = await handler(webhookRequest(ID, "sbagliato-sbagliato-sbagliato"));
  assert.equal(res.status, 403);
  assert.equal(sent.length, 0);
});

test("webhook: secret non configurato -> 503, nessun invio", async () => {
  const db = makeDb({ campaigns: [rapidoRow] });
  const sent = [];
  const { handler } = runHandler(emailJs, { db, sent, env: { QUOTE_EMAIL_WEBHOOK_SECRET: "" }, extraGlobals: emailGlobals });
  const res = await handler(webhookRequest());
  assert.equal(res.status, 503);
  assert.equal(sent.length, 0);
});

test("webhook: una richiesta salvata -> esattamente 2 email (admin + cliente), una per tipo, colonne valorizzate", async () => {
  const db = makeDb({ campaigns: [rapidoRow] });
  const sent = [];
  const { handler } = runHandler(emailJs, { db, sent, env: { QUOTE_EMAIL_WEBHOOK_SECRET: SECRET }, extraGlobals: emailGlobals });
  const res = await handler(webhookRequest());
  assert.equal(res.status, 200);
  assert.equal(sent.length, 2);
  const admin = sent.find((m) => m.to === "info@volantinipro.it");
  const customer = sent.find((m) => m.to === "mario@example.com");
  assert.ok(admin && customer);
  assert.equal(admin.replyTo, "mario@example.com");
  assert.match(customer.subject, new RegExp(ID));
  const row = db.tables.campaigns[0];
  assert.ok(row.email_admin_sent_at && row.email_customer_sent_at);
  assert.deepEqual([...db.idem.keys()].sort(), [`quote_admin:${ID}`, `quote_customer:${ID}`]);

  // Secondo webhook per la stessa riga (retry pg_net): nessuna nuova email.
  const again = await handler(webhookRequest());
  assert.equal(again.status, 200);
  assert.equal(sent.length, 2);
});

test("webhook: QUOTE_ADMIN_EMAIL_TO (solo server) sposta la notifica admin su una casella di prova", async () => {
  const db = makeDb({ campaigns: [rapidoRow] });
  const sent = [];
  const { handler } = runHandler(emailJs, { db, sent, env: { QUOTE_EMAIL_WEBHOOK_SECRET: SECRET, QUOTE_ADMIN_EMAIL_TO: "qa-admin@example.com" }, extraGlobals: emailGlobals });
  await handler(webhookRequest());
  assert.deepEqual(sent.map((m) => m.to).sort(), ["mario@example.com", "qa-admin@example.com"]);
  // Valore non valido: si torna all'indirizzo fisso.
  const db2 = makeDb({ campaigns: [rapidoRow] });
  const sent2 = [];
  const run2 = runHandler(emailJs, { db: db2, sent: sent2, env: { QUOTE_EMAIL_WEBHOOK_SECRET: SECRET, QUOTE_ADMIN_EMAIL_TO: "non-una-email" }, extraGlobals: emailGlobals });
  await run2.handler(webhookRequest());
  assert.ok(sent2.some((m) => m.to === "info@volantinipro.it"));
});

test("webhook: stessa chiave del vecchio invio dal browser -> nessun doppione se il cliente aveva gia' ricevuto", async () => {
  const db = makeDb({ campaigns: [rapidoRow] });
  db.idem.set(`quote_customer:${ID}`, "sent");
  const sent = [];
  const { handler } = runHandler(emailJs, { db, sent, env: { QUOTE_EMAIL_WEBHOOK_SECRET: SECRET }, extraGlobals: emailGlobals });
  await handler(webhookRequest());
  assert.deepEqual(sent.map((m) => m.to), ["info@volantinipro.it"]);
  assert.ok(db.tables.campaigns[0].email_customer_sent_at, "dedup segna comunque la colonna");
});

test("webhook: email fallita -> errore loggato con l'ID richiesta, riga intatta, colonna vuota", async () => {
  const db = makeDb({ campaigns: [rapidoRow] });
  const sent = [];
  const { handler, errors } = runHandler(emailJs, { db, sent, env: { QUOTE_EMAIL_WEBHOOK_SECRET: SECRET }, failSend: (m) => m.to === "mario@example.com", extraGlobals: emailGlobals });
  const res = await handler(webhookRequest());
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.equal(db.tables.campaigns.length, 1);
  assert.ok(db.tables.campaigns[0].email_admin_sent_at);
  assert.equal(db.tables.campaigns[0].email_customer_sent_at, undefined);
  assert.ok(errors.some(([tag, info]) => /WEBHOOK_SEND_FAILED/.test(tag) && info.campaign_id === ID && info.kind === "customer"));
});

test("webhook: riga non trovata o non pubblica -> nessuna email", async () => {
  const sent = [];
  const db = makeDb({ campaigns: [{ ...rapidoRow, source: "admin" }] });
  const { handler } = runHandler(emailJs, { db, sent, env: { QUOTE_EMAIL_WEBHOOK_SECRET: SECRET }, extraGlobals: emailGlobals });
  assert.equal((await (await handler(webhookRequest())).json()).skipped, "not_public_request");
  assert.equal((await (await handler(webhookRequest("99999999-2222-4333-8444-555555555555"))).json()).skipped, "not_found");
  assert.equal(sent.length, 0);
});

test("webhook Business su progetto: email inviate senza importo", async () => {
  const db = makeDb({ campaigns: [businessRow] });
  const sent = [];
  const { handler } = runHandler(emailJs, { db, sent, env: { QUOTE_EMAIL_WEBHOOK_SECRET: SECRET }, extraGlobals: emailGlobals });
  await handler(webhookRequest());
  assert.equal(sent.length, 2);
  for (const m of sent) assert.match(m.text, new RegExp(ON_PROJECT_EMAIL_TEXT));
});

// ---------------------------------------------------------------------------
// 3. submit-campaign-request: client_request_id
// ---------------------------------------------------------------------------
const submitJs = loadFunction("supabase/functions/submit-campaign-request/index.ts");

function submitRequest(extra = {}) {
  return new Request("https://example.invalid/submit", {
    method: "POST",
    body: JSON.stringify({
      client_name: "Mario Rossi", client_email: "mario@example.com", city_name: "Milano",
      flyer_quantity: 20000, total_amount: 770, service_type: "d2d",
      campaignZones: [{ municipality: "Milano", quantity: 20000, priority: 1, lat: 45.46, lng: 9.19 }],
      metadata: { request_stage: "preventivo_rapido" },
      ...extra,
    }),
  });
}

test("submit: la chiave del browser viene salvata; 'Riprova' con la stessa chiave non crea una seconda riga", async () => {
  const db = makeDb({ campaigns: [], campaign_zones: [] });
  const { handler, logs } = runHandler(submitJs, { db, sent: [] });
  const key = "6f1c2d3e-aaaa-4bbb-8ccc-123456789abc";
  const first = await (await handler(submitRequest({ client_request_id: key }))).json();
  assert.ok(first.success && first.campaign.id);
  assert.equal(db.tables.campaigns.length, 1);
  assert.equal(db.tables.campaigns[0].client_request_id, key);
  assert.equal(db.tables.campaigns[0].source, "quote_requests");
  assert.equal(db.tables.campaigns[0].metadata.request_stage, "preventivo_rapido");

  const retry = await (await handler(submitRequest({ client_request_id: key, total_amount: 771 }))).json();
  assert.equal(retry.idempotent, true);
  assert.equal(retry.campaign.id, first.campaign.id);
  assert.equal(db.tables.campaigns.length, 1);

  // Log dei tempi per fase (ms) con l'ID richiesta.
  const timing = logs.map(([l]) => JSON.parse(l)).filter((l) => l.event === "timing");
  assert.equal(timing.length, 2);
  assert.equal(timing[0].outcome, "created");
  assert.equal(timing[0].campaign_id, first.campaign.id);
  for (const k of ["parse_ms", "auth_ms", "fingerprint_lookup_ms", "insert_campaign_ms", "insert_zones_ms", "total_ms"]) assert.equal(typeof timing[0][k], "number", k);
  assert.equal(timing[1].outcome, "idempotent_request_id");
});

test("submit: chiave non valida ignorata (nessun errore, nessuna colonna)", async () => {
  const db = makeDb({ campaigns: [], campaign_zones: [] });
  const { handler } = runHandler(submitJs, { db, sent: [] });
  const res = await (await handler(submitRequest({ client_request_id: "x y'; drop" }))).json();
  assert.ok(res.success);
  assert.equal(db.tables.campaigns[0].client_request_id, undefined);
});

test("submit: colonna client_request_id non ancora creata -> la richiesta si salva comunque", async () => {
  let failedOnce = false;
  const db = makeDb({ campaigns: [], campaign_zones: [] }, {
    insertError: (table, row) => {
      if (table === "campaigns" && row.client_request_id && !failedOnce) {
        failedOnce = true;
        return { code: "PGRST204", message: "Could not find the 'client_request_id' column of 'campaigns' in the schema cache" };
      }
      return null;
    },
  });
  const { handler } = runHandler(submitJs, { db, sent: [] });
  const res = await (await handler(submitRequest({ client_request_id: "6f1c2d3e-aaaa-4bbb-8ccc-123456789abc" }))).json();
  assert.ok(res.success && res.campaign.id);
  assert.equal(db.tables.campaigns.length, 1);
});

test("submit: due tentativi concorrenti con la stessa chiave -> vince il primo (23505)", async () => {
  const key = "7f1c2d3e-aaaa-4bbb-8ccc-123456789abc";
  const existing = { id: ID, client_request_id: key, client_email: "mario@example.com", metadata: {} };
  let firstLookup = true;
  const db = makeDb({ campaigns: [existing], campaign_zones: [] });
  const original = db.client.from.bind(db.client);
  // La prima lettura per chiave non vede la riga (arriva in parallelo), l'insert va in 23505.
  db.client.from = (table) => {
    const api = original(table);
    const eq = api.eq;
    api.eq = (c, v) => {
      if (c === "client_request_id" && firstLookup) { firstLookup = false; return eq("client_request_id", "__none__"); }
      return eq(c, v);
    };
    return api;
  };
  const { handler } = runHandler(submitJs, { db, sent: [] });
  const res = await (await handler(submitRequest({ client_request_id: key }))).json();
  assert.equal(res.idempotent, true);
  assert.equal(res.campaign.id, ID);
  assert.equal(db.tables.campaigns.length, 1);
});

// ---------------------------------------------------------------------------
// 4. send-consultation-request: conferma al cliente + idempotenza
// ---------------------------------------------------------------------------
const consultJs = loadFunction("supabase/functions/send-consultation-request/index.ts");
const consultGlobals = { ...consultationEmail };

function consultRequest(extra = {}) {
  return new Request("https://example.invalid/consult", {
    method: "POST",
    headers: { "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 200)}` },
    body: JSON.stringify({ nome: "Mario Rossi", telefono: "3331234567", comune: "Milano", servizio: "d2d", quantita: 5000, timing: "asap", _hp: "", ...extra }),
  });
}

test("consulente con email: email interna + conferma al cliente, colonne valorizzate", async () => {
  const db = makeDb({ consultation_requests: [] });
  const sent = [];
  const { handler } = runHandler(consultJs, { db, sent, extraGlobals: consultGlobals });
  const body = await (await handler(consultRequest({ email: "mario@example.com", client_request_id: "8f1c2d3e-aaaa-4bbb-8ccc-123456789abc" }))).json();
  assert.equal(body.ok, true);
  assert.equal(sent.length, 2);
  const customer = sent.find((m) => m.to === "mario@example.com");
  assert.ok(customer);
  assert.match(customer.text, new RegExp(body.id));
  assert.match(customer.text, /24 ore lavorative/);
  assert.match(customer.text, /351 767 3737/);
  const row = db.tables.consultation_requests[0];
  assert.ok(row.email_admin_sent_at && row.email_customer_sent_at);
  assert.equal(row.client_request_id, "8f1c2d3e-aaaa-4bbb-8ccc-123456789abc");
});

test("consulente senza email: solo l'email interna", async () => {
  const db = makeDb({ consultation_requests: [] });
  const sent = [];
  const { handler } = runHandler(consultJs, { db, sent, extraGlobals: consultGlobals });
  const body = await (await handler(consultRequest())).json();
  assert.equal(body.ok, true);
  assert.equal(sent.length, 1);
  assert.notEqual(sent[0].to, undefined);
  assert.equal(body.customerEmailDispatched, null);
});

test("consulente 'Riprova' con la stessa chiave: nessuna seconda riga, nessuna seconda email", async () => {
  const db = makeDb({ consultation_requests: [] });
  const sent = [];
  const { handler } = runHandler(consultJs, { db, sent, extraGlobals: consultGlobals });
  const key = "9f1c2d3e-aaaa-4bbb-8ccc-123456789abc";
  const first = await (await handler(consultRequest({ email: "mario@example.com", client_request_id: key }))).json();
  const retry = await (await handler(consultRequest({ email: "mario@example.com", client_request_id: key }))).json();
  assert.equal(retry.id, first.id);
  assert.equal(retry.deduped, true);
  assert.equal(db.tables.consultation_requests.length, 1);
  assert.equal(sent.length, 2);
});

// ---------------------------------------------------------------------------
// 5. Chiave di idempotenza lato browser
// ---------------------------------------------------------------------------
test("chiave browser: stessa richiesta -> stessa chiave; dati cambiati o reset -> chiave nuova; formato accettato dal server", () => {
  const store = createRequestKeyStore();
  const payload = { client_email: "a@b.it", client_name: "A", city_name: "Milano", flyer_quantity: 1000, total_amount: 50, campaignZones: [{ municipality: "Milano", quantity: 1000 }], metadata: { request_stage: "preventivo_rapido" } };
  const k1 = store.keyFor(campaignRequestSignature(payload));
  assert.equal(store.keyFor(campaignRequestSignature({ ...payload })), k1);
  assert.match(k1, /^[A-Za-z0-9-]{8,100}$/);
  const k2 = store.keyFor(campaignRequestSignature({ ...payload, flyer_quantity: 2000 }));
  assert.notEqual(k2, k1);
  store.reset();
  assert.notEqual(store.keyFor(requestSignature(["x"])), k2);
});

// ---------------------------------------------------------------------------
// 6. Wiring client: niente invio dal browser, niente ID inventati, timeout 20 s
// ---------------------------------------------------------------------------
test("client: nessuna chiamata diretta all'invio email per i preventivi; Riprova e ID reale", () => {
  const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  const quick = read("src/pages/public/QuickQuotePage.jsx");
  const step4 = read("src/pages/public/configurator/Step4.jsx");
  const panel = read("src/pages/public/configurator/step4/Step4CampaignActionsPanel.jsx");
  const consultant = read("src/pages/public/ConsultantPage.jsx");
  for (const src of [quick, step4]) {
    assert.doesNotMatch(src, /sendQuote(ByEmail|AdminNotification|CustomerConfirmation)/);
    assert.doesNotMatch(src, /crypto\.randomUUID/);
  }
  assert.match(quick, /"Riprova"/);
  assert.match(consultant, /"Riprova"/);
  assert.match(consultant, /clientRequestId/);
  // Conferma guidato: via "Inoltro richiesta in corso…" al successo, frase 24 ore lavorative.
  assert.match(step4, /setConfirmSyncStatus\(""\);\s*\r?\n\s*setSavedCampaign\(savedRow\);/);
  assert.doesNotMatch(panel, /entro 1h/);
  assert.match(panel, /ti contattiamo entro 24 ore lavorative/);
  assert.match(read("src/api/sendConsultationRequest.js"), /CONSULTATION_TIMEOUT_MS = 20000/);
});

test("SQL P2: colonne, indice unico, trigger solo su source = quote_requests, secret dal Vault", () => {
  const sql = fs.readFileSync(new URL("../supabase/migrations/20261130120000_quote_request_email_webhook.sql", import.meta.url), "utf8");
  for (const col of ["client_request_id", "email_admin_sent_at", "email_customer_sent_at"]) {
    assert.match(sql, new RegExp(`alter table public\\.campaigns add column if not exists ${col}`));
    assert.match(sql, new RegExp(`alter table public\\.consultation_requests add column if not exists ${col}`));
  }
  assert.match(sql, /create unique index if not exists campaigns_client_request_id_key/);
  assert.match(sql, /after insert on public\.campaigns[\s\S]*when \(new\.source = 'quote_requests'\)/);
  assert.match(sql, /vault\.decrypted_secrets where name = 'quote_email_webhook_secret'/);
  assert.match(sql, /'x-quote-webhook-secret', hook_secret/);
  assert.doesNotMatch(sql, /mqkelrsvksrzrpmbstvd|lmcdmsnmatbgouybxonm/);
});
