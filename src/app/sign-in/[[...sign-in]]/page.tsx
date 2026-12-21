import { SignIn } from '@clerk/nextjs';

export default function SignInPage() {
  return (
    <main className='mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 p-4'>
      <h1 className='text-2xl font-semibold'>Invoice AI</h1>
      <SignIn signUpUrl='/sign-up' fallbackRedirectUrl='/dashboard' />
    </main>
  );
}
