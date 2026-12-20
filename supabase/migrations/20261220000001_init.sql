-- Invoice AI: core schema, row level security, storage buckets, public verification.

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Businesses: one per user.
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  business_name text not null check (char_length(btrim(business_name)) between 1 and 120),
  phone text not null check (char_length(btrim(phone)) between 5 and 30),
  address text not null check (char_length(btrim(address)) between 1 and 500),
  logo_url text,
  show_customer_on_verify boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger businesses_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();

-- Invoice templates: structured data, never a flattened image.
create table public.invoice_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  template_name text not null default 'My invoice template'
    check (char_length(btrim(template_name)) between 1 and 120),
  template_structure_json jsonb not null check (jsonb_typeof(template_structure_json) = 'object'),
  styling_json jsonb not null default '{}'::jsonb check (jsonb_typeof(styling_json) = 'object'),
  table_configuration_json jsonb not null default '{}'::jsonb
    check (jsonb_typeof(table_configuration_json) = 'object'),
  source_file_path text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index invoice_templates_one_default_per_user
  on public.invoice_templates (user_id) where is_default;
create index invoice_templates_user_idx on public.invoice_templates (user_id, updated_at desc);
create trigger invoice_templates_updated_at before update on public.invoice_templates
  for each row execute function public.set_updated_at();

-- Invoices: each keeps a snapshot of the design it was issued with.
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  template_id uuid references public.invoice_templates (id) on delete set null,
  template_snapshot_json jsonb not null check (jsonb_typeof(template_snapshot_json) = 'object'),
  business_snapshot_json jsonb not null check (jsonb_typeof(business_snapshot_json) = 'object'),
  invoice_number text not null check (char_length(btrim(invoice_number)) between 1 and 60),
  customer_details_json jsonb not null default '{}'::jsonb
    check (jsonb_typeof(customer_details_json) = 'object'),
  line_items_json jsonb not null default '[]'::jsonb check (jsonb_typeof(line_items_json) = 'array'),
  subtotal numeric(14, 2) not null default 0 check (subtotal >= 0),
  tax numeric(14, 2) not null default 0 check (tax >= 0),
  discount numeric(14, 2) not null default 0 check (discount >= 0),
  grand_total numeric(14, 2) not null default 0 check (grand_total >= 0),
  currency text not null default 'NGN' check (char_length(currency) = 3),
  invoice_date date not null default current_date,
  notes text,
  qr_token text not null unique
    default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  verification_status text not null default 'valid' check (verification_status in ('valid', 'revoked')),
  status text not null default 'issued' check (status in ('draft', 'issued', 'void')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, invoice_number)
);
create index invoices_user_created_idx on public.invoices (user_id, created_at desc);
create index invoices_user_date_idx on public.invoices (user_id, invoice_date desc);
create trigger invoices_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

-- The id, owner and QR token of an invoice can never change.
create or replace function public.invoices_lock_identity()
returns trigger language plpgsql as $$
begin
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.qr_token is distinct from old.qr_token then
    raise exception 'invoice identity fields are immutable';
  end if;
  return new;
end;
$$;
create trigger invoices_lock_identity before update on public.invoices
  for each row execute function public.invoices_lock_identity();

create table public.invoice_files (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  original_upload_path text,
  generated_pdf_path text,
  created_at timestamptz not null default now()
);
create index invoice_files_invoice_idx on public.invoice_files (invoice_id);

-- Row level security: every row belongs to exactly one user.
alter table public.businesses enable row level security;
alter table public.invoice_templates enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_files enable row level security;

create policy businesses_owner on public.businesses
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy templates_owner on public.invoice_templates
  for all to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.businesses b where b.id = business_id and b.user_id = auth.uid())
  );

create policy invoices_owner on public.invoices
  for all to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (template_id is null
         or exists (select 1 from public.invoice_templates t
                    where t.id = template_id and t.user_id = auth.uid()))
  );

create policy invoice_files_owner on public.invoice_files
  for all to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.invoices i where i.id = invoice_id and i.user_id = auth.uid())
  );

-- Storage: private buckets, one folder per user.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('invoice-uploads', 'invoice-uploads', false, 10485760,
    array['image/jpeg', 'image/png', 'application/pdf']),
  ('invoice-pdfs', 'invoice-pdfs', false, 10485760, array['application/pdf']),
  ('business-logos', 'business-logos', false, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy invoice_storage_select on storage.objects for select to authenticated
  using (bucket_id in ('invoice-uploads', 'invoice-pdfs', 'business-logos')
         and (storage.foldername(name))[1] = auth.uid()::text);
create policy invoice_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('invoice-uploads', 'invoice-pdfs', 'business-logos')
              and (storage.foldername(name))[1] = auth.uid()::text);
create policy invoice_storage_update on storage.objects for update to authenticated
  using (bucket_id in ('invoice-uploads', 'invoice-pdfs', 'business-logos')
         and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id in ('invoice-uploads', 'invoice-pdfs', 'business-logos')
              and (storage.foldername(name))[1] = auth.uid()::text);
create policy invoice_storage_delete on storage.objects for delete to authenticated
  using (bucket_id in ('invoice-uploads', 'invoice-pdfs', 'business-logos')
         and (storage.foldername(name))[1] = auth.uid()::text);

-- Public verification: the only door anonymous visitors get.
-- Returns a minimal, non-sensitive view of one invoice by its secret token.
create or replace function public.verify_invoice(p_token text)
returns table (
  business_name text,
  invoice_number text,
  invoice_date date,
  customer_name text,
  grand_total numeric,
  currency text,
  verification_status text,
  issued_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select
    b.business_name,
    i.invoice_number,
    i.invoice_date,
    case when b.show_customer_on_verify then i.customer_details_json ->> 'name' else null end,
    i.grand_total,
    i.currency,
    i.verification_status,
    i.created_at
  from public.invoices i
  join public.businesses b on b.user_id = i.user_id
  where char_length(p_token) between 32 and 128
    and i.qr_token = p_token
    and i.status = 'issued';
$$;
revoke all on function public.verify_invoice(text) from public;
grant execute on function public.verify_invoice(text) to anon, authenticated;
