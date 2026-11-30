-- P2 (2026-11-30) — invio email lato server per ogni richiesta salvata.
--
-- Cosa fa:
--   1. campaigns: client_request_id (chiave di idempotenza generata dal browser al
--      primo click, unica) + email_admin_sent_at / email_customer_sent_at (una
--      sola email per tipo; valorizzate da send-email-conferma dopo l'invio).
--   2. consultation_requests: stesse tre colonne (il form consulente invia le
--      sue email dalla propria Edge Function, ma registra qui l'esito).
--   3. Trigger AFTER INSERT su campaigns (solo righe arrivate da
--      submit-campaign-request, source = 'quote_requests') che chiama
--      send-email-conferma con pg_net (equivalente a un Database Webhook, ma il
--      secret resta nel Vault invece che in chiaro nella definizione del
--      webhook). Il body contiene SOLO l'id: la funzione rilegge la riga.
--
-- Prerequisiti (manuali, prima di eseguire questo file — vedi istruzioni P2):
--   vault.create_secret('<url funzione>',  'quote_email_function_url')
--   vault.create_secret('<anon key>',      'quote_email_function_anon_key')
--   vault.create_secret('<secret casuale>','quote_email_webhook_secret')
--   e su send-email-conferma il secret QUOTE_EMAIL_WEBHOOK_SECRET con lo stesso valore.
--
-- Nessun dato esistente viene modificato: solo colonne nullable nuove, un indice,
-- una funzione e un trigger. pg_net è già abilitato (20260826180000).
-- Idempotente: si può rieseguire.

begin;

-- Fail-closed: senza i tre secret non creiamo un trigger che chiamerebbe la
-- funzione con header vuoti a ogni richiesta.
do $$
declare
  missing text;
begin
  select string_agg(n, ', ') into missing
  from unnest(array['quote_email_function_url', 'quote_email_function_anon_key', 'quote_email_webhook_secret']) as n
  where not exists (select 1 from vault.secrets s where s.name = n);
  if missing is not null then
    raise exception 'Secret Vault mancanti: %. Crearli con vault.create_secret PRIMA di questo script.', missing;
  end if;
end;
$$;

-- 1. campaigns
alter table public.campaigns add column if not exists client_request_id text;
alter table public.campaigns add column if not exists email_admin_sent_at timestamptz;
alter table public.campaigns add column if not exists email_customer_sent_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'campaigns_client_request_id_format') then
    alter table public.campaigns add constraint campaigns_client_request_id_format
      check (client_request_id is null or client_request_id ~ '^[A-Za-z0-9-]{8,100}$');
  end if;
end;
$$;

create unique index if not exists campaigns_client_request_id_key
  on public.campaigns (client_request_id)
  where client_request_id is not null;

-- 2. consultation_requests
alter table public.consultation_requests add column if not exists client_request_id text;
alter table public.consultation_requests add column if not exists email_admin_sent_at timestamptz;
alter table public.consultation_requests add column if not exists email_customer_sent_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'consultation_requests_client_request_id_format') then
    alter table public.consultation_requests add constraint consultation_requests_client_request_id_format
      check (client_request_id is null or client_request_id ~ '^[A-Za-z0-9-]{8,100}$');
  end if;
end;
$$;

create unique index if not exists consultation_requests_client_request_id_key
  on public.consultation_requests (client_request_id)
  where client_request_id is not null;

-- 3. Trigger -> send-email-conferma
create or replace function public.notify_quote_request_inserted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  fn_url text;
  anon_key text;
  hook_secret text;
begin
  select decrypted_secret into fn_url from vault.decrypted_secrets where name = 'quote_email_function_url';
  select decrypted_secret into anon_key from vault.decrypted_secrets where name = 'quote_email_function_anon_key';
  select decrypted_secret into hook_secret from vault.decrypted_secrets where name = 'quote_email_webhook_secret';

  if fn_url is null or anon_key is null or hook_secret is null then
    -- Mai bloccare il salvataggio della richiesta per un problema di notifica.
    raise warning 'notify_quote_request_inserted: secret Vault mancanti, email non richiesta per %', new.id;
    return null;
  end if;

  -- Asincrono: pg_net accoda la richiesta e la invia dopo il COMMIT; se la
  -- transazione fallisce non parte nulla. L'INSERT non aspetta Resend.
  perform net.http_post(
    url := fn_url,
    headers := pg_catalog.jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', anon_key,
      'Authorization', 'Bearer ' || anon_key,
      'x-quote-webhook-secret', hook_secret
    ),
    body := pg_catalog.jsonb_build_object(
      'type', 'INSERT',
      'table', 'campaigns',
      'schema', 'public',
      'record', pg_catalog.jsonb_build_object('id', new.id)
    ),
    timeout_milliseconds := 25000
  );
  return null;
exception when others then
  raise warning 'notify_quote_request_inserted: % (campaign %)', sqlerrm, new.id;
  return null;
end;
$fn$;

revoke all on function public.notify_quote_request_inserted() from public, anon, authenticated;

drop trigger if exists campaigns_quote_request_email_trg on public.campaigns;
create trigger campaigns_quote_request_email_trg
  after insert on public.campaigns
  for each row
  when (new.source = 'quote_requests')
  execute function public.notify_quote_request_inserted();

commit;

-- Verifica (sola lettura) dopo l'esecuzione:
-- select column_name from information_schema.columns
--  where table_schema = 'public' and table_name in ('campaigns', 'consultation_requests')
--    and column_name in ('client_request_id', 'email_admin_sent_at', 'email_customer_sent_at');
-- select tgname, tgenabled from pg_trigger where tgname = 'campaigns_quote_request_email_trg';
