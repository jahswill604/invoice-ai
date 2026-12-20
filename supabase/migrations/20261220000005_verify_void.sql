-- A voided invoice must still answer on its QR page (as revoked), not look like it never existed.
-- Drafts stay hidden.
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
    and i.status in ('issued', 'void');
$$;
revoke all on function public.verify_invoice(text) from public;
grant execute on function public.verify_invoice(text) to anon, authenticated;
