-- Rollback di 20261130120000_quote_request_email_webhook.sql
--
-- Passo 1 (sempre, sicuro): ferma le email automatiche. Le colonne restano e
-- non danno fastidio al codice precedente.
begin;
drop trigger if exists campaigns_quote_request_email_trg on public.campaigns;
drop function if exists public.notify_quote_request_inserted();
commit;

-- Passo 2 (solo se si torna anche alla versione precedente di
-- submit-campaign-request e send-consultation-request, che non scrivono
-- client_request_id). ATTENZIONE: cancella gli id di idempotenza e le date di
-- invio email già registrate.
-- begin;
-- drop index if exists public.campaigns_client_request_id_key;
-- alter table public.campaigns drop constraint if exists campaigns_client_request_id_format;
-- alter table public.campaigns drop column if exists client_request_id;
-- alter table public.campaigns drop column if exists email_admin_sent_at;
-- alter table public.campaigns drop column if exists email_customer_sent_at;
-- drop index if exists public.consultation_requests_client_request_id_key;
-- alter table public.consultation_requests drop constraint if exists consultation_requests_client_request_id_format;
-- alter table public.consultation_requests drop column if exists client_request_id;
-- alter table public.consultation_requests drop column if exists email_admin_sent_at;
-- alter table public.consultation_requests drop column if exists email_customer_sent_at;
-- commit;

-- Passo 3 (opzionale): rimuovere i secret dal Vault.
-- delete from vault.secrets where name in ('quote_email_function_url', 'quote_email_function_anon_key', 'quote_email_webhook_secret');
