-- Columns needed to store and re-render a complete issued invoice, plus a guard against double saves.
alter table public.invoices
  add column if not exists client_key uuid,
  add column if not exists payment text,
  add column if not exists amount_in_words text,
  add column if not exists calc_json jsonb not null default '{}'::jsonb
    check (jsonb_typeof(calc_json) = 'object');

-- One save per client key per user: a double tap cannot create a second invoice.
create unique index if not exists invoices_user_client_key_idx
  on public.invoices (user_id, client_key) where client_key is not null;
