alter table public.businesses
  add column currency text not null default 'NGN' check (char_length(currency) = 3);

-- Safe retries: a repeated save with the same key returns the same invoice.
alter table public.invoices add column idempotency_key uuid;
create unique index invoices_idempotency_idx
  on public.invoices (user_id, idempotency_key) where idempotency_key is not null;

-- Payment text, calculation settings and the exact totals as displayed.
alter table public.invoices
  add column extras_json jsonb not null default '{}'::jsonb
  check (jsonb_typeof(extras_json) = 'object');
