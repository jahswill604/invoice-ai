'use client';

import { ui } from '@/components/ui';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className='mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6'>
      <p className={ui.error} role='alert'>Something went wrong while loading this page.</p>
      <button type='button' onClick={reset} className={ui.primary}>Try again</button>
    </main>
  );
}
