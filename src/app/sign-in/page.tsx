'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ui } from '@/components/ui';

type Mode = 'signin' | 'signup';

export default function SignInPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.includes('@') || !email.includes('.')) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    const supabase = createClient();

    if (mode === 'signin') {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (signInError) {
        setError('Incorrect email or password.');
        return;
      }
      router.replace('/dashboard');
      router.refresh();
      return;
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding` },
    });
    setBusy(false);
    if (signUpError) {
      setError(signUpError.message);
      return;
    }
    if (data.session) {
      router.replace('/onboarding');
      router.refresh();
      return;
    }
    setNotice('Check your email to confirm your account, then sign in.');
  }

  async function oauth(provider: 'google' | 'apple') {
    setError(null);
    const supabase = createClient();
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (oauthError) setError('This sign-in option is not available right now.');
  }

  return (
    <main className='mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6'>
      <div className='text-center'>
        <h1 className='text-2xl font-semibold'>Invoice AI</h1>
        <p className='mt-1 text-sm text-slate-600'>Create professional invoices in minutes.</p>
      </div>

      <div className={ui.card}>
        <div className='mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-medium'>
          {(['signin', 'signup'] as const).map((m) => (
            <button
              key={m}
              type='button'
              onClick={() => {
                setMode(m);
                setError(null);
                setNotice(null);
              }}
              className={`rounded-lg py-2 ${mode === m ? 'bg-white shadow-sm' : 'text-slate-600'}`}
            >
              {m === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className='space-y-4' noValidate>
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
          <div>
            <label htmlFor='password' className={ui.label}>Password</label>
            <div className='relative'>
              <input
                id='password'
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={ui.input}
              />
              <button
                type='button'
                onClick={() => setShowPassword((v) => !v)}
                className='absolute inset-y-0 right-3 text-xs font-medium text-slate-500'
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {error && <p className={ui.error} role='alert'>{error}</p>}
          {notice && <p className={ui.notice}>{notice}</p>}

          <button type='submit' disabled={busy} className={ui.primary}>
            {busy ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>

          {mode === 'signin' && (
            <p className='text-center text-sm'>
              <Link href='/forgot-password' className='text-blue-600 hover:underline'>
                Forgot your password?
              </Link>
            </p>
          )}
        </form>

        <div className='my-5 flex items-center gap-3 text-xs text-slate-400'>
          <span className='h-px flex-1 bg-slate-200' />
          or
          <span className='h-px flex-1 bg-slate-200' />
        </div>

        <div className='grid grid-cols-2 gap-3'>
          <button type='button' onClick={() => oauth('google')} className={ui.secondary}>Google</button>
          <button type='button' onClick={() => oauth('apple')} className={ui.secondary}>Apple</button>
        </div>
      </div>
    </main>
  );
}
