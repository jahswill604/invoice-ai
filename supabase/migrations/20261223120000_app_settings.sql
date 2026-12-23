-- One app-wide switch for adding and removing rows and columns. Off until an admin turns it on.
create table public.app_settings (
  id boolean primary key default true check (id),
  rows_columns boolean not null default false
);
insert into public.app_settings (id) values (true);

-- Who may change app settings. Rows are added by hand with SQL only.
create table public.app_admins (user_id text primary key);

alter table public.app_settings enable row level security;
alter table public.app_admins enable row level security;

revoke all on public.app_settings, public.app_admins from anon, authenticated;
grant select on public.app_settings, public.app_admins to authenticated;
grant update (rows_columns) on public.app_settings to authenticated;

create policy "see own admin row" on public.app_admins for select to authenticated
  using (user_id = (select auth.jwt() ->> 'sub'));
create policy "everyone signed in reads settings" on public.app_settings for select to authenticated
  using (true);
create policy "admins change settings" on public.app_settings for update to authenticated
  using (exists (select 1 from public.app_admins where user_id = (select auth.jwt() ->> 'sub')))
  with check (exists (select 1 from public.app_admins where user_id = (select auth.jwt() ->> 'sub')));
