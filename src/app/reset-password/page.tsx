'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ui } from '@/components/ui';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError('This reset link has expired. Request a new one.');
      return;
    }
    router.replace('/dashboard');
    router.refresh();
  }

  return (
    <main className='mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6'>
      <div className={ui.card}>
        <h1 className='text-xl font-semibold'>Choose a new password</h1>
        <form onSubmit={onSubmit} className='mt-4 space-y-4' noValidate>
          <div>
            <label htmlFor='password' className={ui.label}>New password</label>
            <input
              id='password'
              type='password'
              autoComplete='new-password'
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={ui.input}
            />
          </div>
          <div>
            <label htmlFor='confirm' className={ui.label}>Confirm password</label>
            <input
              id='confirm'
              type='password'
              autoComplete='new-password'
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={ui.input}
            />
          </div>
          {error && <p className={ui.error} role='alert'>{error}</p>}
          <button type='submit' disabled={busy} className={ui.primary}>
            {busy ? 'Saving...' : 'Save new password'}
          </button>
        </form>
      </div>
    </main>
  );
}
