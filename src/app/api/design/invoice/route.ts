import { getAppState } from '@/lib/app-state';
import { cleanSheet } from '@/lib/exact/sheet';
import { markSignature } from '@/lib/exact/signature';
import { loadSignature } from '@/lib/exact/signature-store';

export async function POST(request: Request) {
  const { supabase, user, business } = await getAppState();
  const body = (await request.json().catch(() => null)) as { sheet?: unknown; key?: unknown; customer?: unknown; total?: unknown; sign?: unknown; customerSignature?: unknown; managerSignature?: unknown } | null;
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
  // Signatures drawn or uploaded here belong to this invoice only and are never stored anywhere else.
  const sent = (value: unknown) => (typeof value === 'string' && value ? value : null);
  const customerSignature = sent(body?.customerSignature);
  const managerSignature = sent(body?.managerSignature);
  if ([customerSignature, managerSignature].some((s) => s && (s.length > 55_000 || !/^iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(s)))) {
    return Response.json({ ok: false, message: 'Please add the signature again.' }, { status: 400 });
  }
  const signature = body?.sign === true ? await loadSignature(supabase, user.id) : managerSignature;
  if (body?.sign === true && !signature) {
    return Response.json({ ok: false, message: 'We could not load your saved signature. Try again, or remove it.' }, { status: 500 });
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
