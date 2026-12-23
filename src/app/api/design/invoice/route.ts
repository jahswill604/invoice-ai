import { getAppState } from '@/lib/app-state';
import { cleanSheet } from '@/lib/exact/sheet';
import { markLines, signSlots } from '@/lib/exact/sign-lines';
import { loadSignature } from '@/lib/exact/signature-store';
import { sameShape } from '@/lib/exact/table-shape';
import { rowsColumnsOn } from '@/lib/rows-columns';

export async function POST(request: Request) {
  const { supabase, user, business } = await getAppState();
  const body = (await request.json().catch(() => null)) as { sheet?: unknown; key?: unknown; customer?: unknown; total?: unknown; signatures?: unknown } | null;
  const sheet = typeof body?.sheet === 'string' && body.sheet.length <= 300_000 ? cleanSheet(body.sheet) : null;
  // No amount is stored as 0.
  const total = body?.total === null ? 0 : Number(body?.total);
  const key = String(body?.key ?? '');
  if (!business || !sheet || !/^[0-9a-f-]{36}$/i.test(key) || !Number.isFinite(total) || total < 0 || total > 1e11) {
    return Response.json({ ok: false, message: 'Check the total and try again.' }, { status: 400 });
  }
  // The same key means the same invoice, so a double tap never makes a second QR code.
  const find = () => supabase.from('invoices').select('id').eq('user_id', user.id).eq('client_key', key).maybeSingle();
  const existing = (await find()).data;
  if (existing) return Response.json({ ok: true, id: existing.id });
  // While rows and columns are switched off, the invoice must keep the shape of the shop's blank copy.
  if (!(await rowsColumnsOn(supabase))) {
    const blank = await supabase.from('exact_copies').select('sheet').eq('user_id', user.id).maybeSingle();
    if (blank.error) return Response.json({ ok: false, message: 'We could not save it. Please try again.' }, { status: 500 });
    const original = blank.data?.sheet ? cleanSheet(blank.data.sheet) : null;
    if (original && !sameShape(original, sheet)) {
      return Response.json({ ok: false, message: 'Changing rows or columns is switched off. Reload the page and try again.' }, { status: 400 });
    }
  }
  // Signatures drawn or uploaded here belong to this invoice only and are never stored anywhere else.
  const slots = signSlots(sheet);
  const signatures: { key: string; data: string }[] = [];
  for (const item of Array.isArray(body?.signatures) ? body.signatures.slice(0, 8) : []) {
    const { key: line, saved, data } = (item ?? {}) as { key?: unknown; saved?: unknown; data?: unknown };
    const slot = slots.find((s) => s.key === line);
    // The saved signature is the business's own, so it never goes on a customer's line.
    if (!slot || signatures.some((s) => s.key === slot.key) || (saved === true && slot.kind !== 'own')) {
      return Response.json({ ok: false, message: 'Please add the signature again.' }, { status: 400 });
    }
    const image = saved === true ? await loadSignature(supabase, user.id) : data;
    if (saved === true && !image) {
      return Response.json({ ok: false, message: 'We could not load your saved signature. Try again, or remove it.' }, { status: 500 });
    }
    if (typeof image !== 'string' || (saved !== true && (image.length > 55_000 || !/^iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(image)))) {
      return Response.json({ ok: false, message: 'Please add the signature again.' }, { status: 400 });
    }
    signatures.push({ key: slot.key, data: image });
  }
  const signed = markLines(sheet, signatures);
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
