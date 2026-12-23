-- The QR page shows the whole invoice. Only someone holding the long random QR token can read it.
create or replace function public.verify_invoice_sheet(p_token text)
returns text
language sql stable security definer set search_path = public as $$
  select i.exact_sheet
  from public.invoices i
  where char_length(p_token) between 32 and 128
    and i.qr_token = p_token
    and i.status in ('issued', 'void');
$$;
revoke all on function public.verify_invoice_sheet(text) from public;
grant execute on function public.verify_invoice_sheet(text) to anon, authenticated;
