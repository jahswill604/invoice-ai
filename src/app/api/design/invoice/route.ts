import { getAppState } from '@/lib/app-state';
import { cleanSheet } from '@/lib/exact/sheet';
import { markSignature } from '@/lib/exact/signature';
import { loadSignature } from '@/lib/exact/signature-store';

export async function POST(request: Request) {
  const { supabase, user, business } = await getAppState();
  const body = (await request.json().catch(() => null)) as { sheet?: unknown; key?: unknown; customer?: unknown; total?: unknown; sign?: unknown; customerSignature?: unknown } | null;
  const sheet = typeof body?.sheet === 'string' && body.sheet.length <= 300_000 ? cleanSheet(body.sheet) : null;
  const total = Number(body?.total);
  const key = String(body?.key ?? '');
  if (!business || !sheet || !/^[0-9a-f-]{36}$/i.test(key) || !Number.isFinite(total) || total < 0 || total > 1e11) {
    return Response.json({ ok: false, message: 'Check the total and try again.' }, { status: 400 });
  }
  // The same key means the same invoice, so a double tap never makes a second QR code.
  const find = () => supabase.from('invoices').select('id').eq('user_id', user.id).eq('client_key', key).maybeSingle();
  const existing = (await find()).data;
  if (existing) return Response.json({ ok: true, id: existing.id });
  const signature = body?.sign === true ? await loadSignature(supabase, user.id) : null;
  if (body?.sign === true && !signature) {
    return Response.json({ ok: false, message: 'We could not load your signature. Try again, or turn it off.' }, { status: 500 });
  }
  // The customer's signature belongs to this invoice only and is never stored anywhere else.
  const customerSignature = typeof body?.customerSignature === 'string' ? body.customerSignature : null;
  if (customerSignature && (customerSignature.length > 55_000 || !/^iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(customerSignature))) {
    return Response.json({ ok: false, message: 'Please add the customer signature again.' }, { status: 400 });
  }
  const signed = markSignature(markSignature(sheet, signature), customerSignature, 'customer');
  if (signed.length > 300_000) {
    return Response.json({ ok: false, message: 'This invoice is too large to save with signatures.' }, { status: 400 });
  }
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('invoices')
    .insert({
      user_id: user.id,
      client_key: key,
      exact_sheet: signed,
      template_snapshot_json: {},
      business_snapshot_json: { business_name: business.business_name },
      invoice_number: `INV-${now.slice(0, 10).replace(/-/g, '')}-${key.slice(0, 6).toUpperCase()}`,
      customer_details_json: { name: String(body?.customer ?? '').trim().slice(0, 200) },
      subtotal: total,
      grand_total: total,
      currency: 'NGN',
    })
    .select('id')
    .single();
  if (error || !data) {
    console.error('[invoice]', error?.code);
    return Response.json({ ok: false, message: 'We could not save it. Please try again.' }, { status: 500 });
  }
  return Response.json({ ok: true, id: data.id });
}
