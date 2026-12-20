'use client';

import Link from 'next/link';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ui } from '@/components/ui';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!email.includes('@') || !email.includes('.')) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    const supabase = createClient();
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setBusy(false);
    // Same message whether or not the account exists, so emails cannot be probed.
    setSent(true);
  }

  return (
    <main className='mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6'>
      <div className={ui.card}>
        <h1 className='text-xl font-semibold'>Reset your password</h1>
        {sent ? (
          <p className={`${ui.notice} mt-4`}>
            If an account exists for that email, a reset link is on its way.
          </p>
        ) : (
          <form onSubmit={onSubmit} className='mt-4 space-y-4' noValidate>
            <div>
              <label htmlFor='email' className={ui.label}>Email</label>
              <input
                id='email'
                type='email'
                autoComplete='email'
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={ui.input}
              />
            </div>
            {error && <p className={ui.error} role='alert'>{error}</p>}
            <button type='submit' disabled={busy} className={ui.primary}>
              {busy ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
        )}
        <p className='mt-4 text-center text-sm'>
          <Link href='/sign-in' className='text-blue-600 hover:underline'>Back to sign in</Link>
        </p>
      </div>
    </main>
  );
}
