import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { createClient } from '@/lib/supabase/server';
import { analyseSampleForUser, isOwnSamplePath } from '@/lib/ai/sample-analysis';
import { ui } from '@/components/ui';

// The AI analysis can take a while on a large PDF.
export const maxDuration = 120;

export default async function DesignerPage({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string }>;
}) {
  const { user, business } = await getAppState();
  if (!business) redirect('/onboarding');

  const { sample } = await searchParams;
  if (typeof sample !== 'string' || !isOwnSamplePath(user.id, sample)) redirect('/upload');

  const supabase = await createClient();
  const analysis = await analyseSampleForUser(supabase, user.id, sample);
  if (!analysis) redirect('/upload');

  const { template, issues, source } = analysis;
  const table = template.elements.find((e) => e.type === 'table');
  const columns = table && table.type === 'table' ? table.columns.map((c) => c.label || '(no label)') : [];

  return (
    <main className='mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6'>
      <div className={ui.card}>
        <h1 className='text-xl font-semibold'>
          {source === 'ai' ? 'Your template is ready' : 'Your starting template is ready'}
        </h1>
        <p className='mt-2 text-sm text-slate-600'>
          {source === 'ai'
            ? 'We studied the design of your invoice and made a blank copy. Old customers, items and prices were left out.'
            : 'We prepared a standard invoice layout for you to start from.'}
        </p>

        <dl className='mt-4 space-y-1 text-sm'>
          <div className='flex justify-between'>
            <dt className='text-slate-500'>Page</dt>
            <dd>{template.page.size}, {template.page.orientation}</dd>
          </div>
          <div className='flex justify-between'>
            <dt className='text-slate-500'>Elements</dt>
            <dd>{template.elements.length}</dd>
          </div>
          <div className='flex justify-between gap-4'>
            <dt className='text-slate-500'>Table columns</dt>
            <dd className='text-right'>{columns.join(', ')}</dd>
          </div>
        </dl>

        {issues.length > 0 && (
          <ul className={`${ui.notice} mt-4 list-disc space-y-1 pl-5`}>
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        )}

        <p className='mt-4 text-sm text-slate-600'>
          The visual designer, where you edit this template, is the next build stage.
        </p>
      </div>
    </main>
  );
}
