import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ui } from '@/components/ui';

export default async function Home() {
  const { userId } = await auth();
  if (userId) redirect('/dashboard');

  return (
    <main className='mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center'>
      <h1 className='text-3xl font-semibold'>Invoice AI</h1>
      <p className='text-slate-600'>Upload an invoice once. Get a reusable, editable template.</p>
      <Link href='/sign-up' className={`${ui.primary} mt-2`}>Create account</Link>
      <Link href='/sign-in' className={ui.secondary}>Sign in</Link>
    </main>
  );
}
