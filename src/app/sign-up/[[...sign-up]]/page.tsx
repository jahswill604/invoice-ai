import { SignUp } from '@clerk/nextjs';

export default function SignUpPage() {
  return (
    <main className='mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 p-4'>
      <h1 className='text-2xl font-semibold'>Invoice AI</h1>
      <SignUp signInUrl='/sign-in' forceRedirectUrl='/onboarding' />
    </main>
  );
}
