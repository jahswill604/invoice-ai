-- One approved invoice copy (blank form) per user. Already applied to the invoice-ai project.
create table public.exact_copies (
  user_id text primary key default public.requesting_user_id(),
  sheet text not null check (char_length(sheet) between 1 and 300000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger exact_copies_updated_at before update on public.exact_copies
  for each row execute function public.set_updated_at();
alter table public.exact_copies enable row level security;
create policy exact_copies_owner on public.exact_copies
  for all to authenticated
  using ((select public.requesting_user_id()) = user_id)
  with check ((select public.requesting_user_id()) = user_id);
