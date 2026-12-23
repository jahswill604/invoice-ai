import { auth } from '@clerk/nextjs/server';
import { headers } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { pdfFilename } from '@/lib/invoice/filename';
import { renderPdf } from '@/lib/invoice/pdf';
import { isUuid, loadSavedInvoice, siteBase } from '@/lib/invoice/saved-invoice';

export const runtime = 'nodejs';

// Returns the invoice as a PDF. Only the owner can fetch it. Add ?inline=1 to open it for printing.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return new Response('Not found', { status: 404 });

  const { userId } = await auth();
  if (!userId) return new Response('Please sign in again.', { status: 401 });
  const supabase = await createClient();

  try {
    const saved = await loadSavedInvoice(supabase, userId, id, siteBase(await headers()));
    if (!saved) return new Response('Not found', { status: 404 });
    const bytes = await renderPdf(saved.pages, `Invoice ${saved.row.invoice_number}`);
    const inline = new URL(request.url).searchParams.get('inline') === '1';
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${pdfFilename(saved.row.invoice_number)}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    // Copied invoices redirect to their own page, where Print / Save PDF lives.
    unstable_rethrow(error);
    return new Response('The PDF could not be created.', { status: 500 });
  }
}
