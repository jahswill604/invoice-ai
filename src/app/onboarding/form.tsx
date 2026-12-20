'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ui } from '@/components/ui';

const STEPS = [
  { key: 'businessName', label: 'Brand / business name', hint: 'Shown at the top of your invoices.' },
  { key: 'phone', label: 'Business phone number', hint: 'Customers will use this to reach you.' },
  { key: 'address', label: 'Business address', hint: 'Printed in your invoice header.' },
] as const;

type Key = (typeof STEPS)[number]['key'];

function validate(key: Key, value: string): string | null {
  const v = value.trim();
  if (key === 'businessName') {
    if (v.length < 1) return 'Enter your business name.';
    if (v.length > 120) return 'Business name is too long.';
  }
  if (key === 'phone') {
    const digits = v.replace(/[^0-9]/g, '');
    if (digits.length < 7 || digits.length > 15) return 'Enter a valid phone number.';
    if (v.length > 30) return 'Phone number is too long.';
  }
  if (key === 'address') {
    if (v.length < 1) return 'Enter your business address.';
    if (v.length > 500) return 'Address is too long.';
  }
  return null;
}

export function OnboardingForm() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<Key, string>>({
    businessName: '',
    phone: '',
    address: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  async function save() {
    setBusy(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.replace('/sign-in');
      return;
    }
    const { error: insertError } = await supabase.from('businesses').insert({
      user_id: user.id,
      business_name: values.businessName.trim(),
      phone: values.phone.trim(),
      address: values.address.trim(),
    });
    // 23505 means the business already exists (double tap or second tab): carry on.
    if (insertError && insertError.code !== '23505') {
      setBusy(false);
      setError('We could not save your details. Please try again.');
      return;
    }
    router.replace('/upload');
    router.refresh();
  }

  async function onContinue(event: React.FormEvent) {
    event.preventDefault();
    const problem = validate(current.key, values[current.key]);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    if (isLast) await save();
    else setStep(step + 1);
  }

  return (
    <div className={ui.card}>
      <p className='text-sm font-medium text-blue-600'>
        Step {step + 1} of {STEPS.length}
      </p>
      <div
        className='mt-2 h-2 overflow-hidden rounded-full bg-slate-100'
        role='progressbar'
        aria-valuemin={1}
        aria-valuemax={STEPS.length}
        aria-valuenow={step + 1}
      >
        <div
          className='h-full rounded-full bg-blue-600 transition-all'
          style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
        />
      </div>

      <h1 className='mt-6 text-xl font-semibold'>Tell us about your business</h1>
      <form onSubmit={onContinue} className='mt-4 space-y-4' noValidate>
        <div>
          <label htmlFor={current.key} className={ui.label}>
            {current.label} <span className='text-red-600'>*</span>
          </label>
          {current.key === 'address' ? (
            <textarea
              id={current.key}
              rows={3}
              value={values.address}
              onChange={(e) => setValues({ ...values, address: e.target.value })}
              className={ui.input}
            />
          ) : (
            <input
              id={current.key}
              type={current.key === 'phone' ? 'tel' : 'text'}
              autoComplete={current.key === 'phone' ? 'tel' : 'organization'}
              value={values[current.key]}
              onChange={(e) => setValues({ ...values, [current.key]: e.target.value })}
              className={ui.input}
            />
          )}
          <p className='mt-1 text-xs text-slate-500'>{current.hint}</p>
        </div>

        {error && <p className={ui.error} role='alert'>{error}</p>}

        <div className='flex gap-3'>
          {step > 0 && (
            <button
              type='button'
              disabled={busy}
              onClick={() => {
                setError(null);
                setStep(step - 1);
              }}
              className={ui.secondary}
            >
              Back
            </button>
          )}
          <button type='submit' disabled={busy} className={ui.primary}>
            {busy ? 'Saving...' : isLast ? 'Finish' : 'Continue'}
          </button>
        </div>
      </form>
    </div>
  );
}
