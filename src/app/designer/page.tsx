import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { ui } from '@/components/ui';

export default async function DesignerPage({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string }>;
}) {
  const { user, business } = await getAppState();
  if (!business) redirect('/onboarding');

  const { sample } = await searchParams;
  // A sample path must sit inside the signed-in user's own folder.
  const valid = typeof sample === 'string' && sample.startsWith(`${user.id}/samples/`);
  if (!valid) redirect('/upload');

  return (
    <main className='mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6'>
      <div className={ui.card}>
        <h1 className='text-xl font-semibold'>Your invoice was uploaded</h1>
        <p className='mt-2 text-sm text-slate-600'>
          The AI layout analysis and the visual designer are the next build stage. Your file is stored
          safely and will be analysed there.
        </p>
      </div>
    </main>
  );
}
