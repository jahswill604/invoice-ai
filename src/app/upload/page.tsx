import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { Uploader } from './uploader';

export default async function UploadPage() {
  const { business, template } = await getAppState();
  if (!business) redirect('/onboarding');
  if (template) redirect('/dashboard');

  return (
    <main className='mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6'>
      <div className={ui}>
        <h1 className='text-xl font-semibold'>Upload a Previous Invoice</h1>
        <p className='mt-1 text-sm text-slate-600'>
          Upload an existing invoice so we can recreate its design as your personal invoice template.
        </p>
        <Uploader />
      </div>
    </main>
  );
}

const ui = 'rounded-2xl border border-slate-200 bg-white p-6 shadow-sm';
