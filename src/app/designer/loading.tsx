// Shown at once while the designer page loads. After an upload the server reads the invoice with AI first,
// which can take up to a minute, so without this the screen would look frozen.
export default function Loading() {
  return (
    <main
      className='mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center'
      role='status'
      aria-live='polite'
    >
      <div className='h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600' />
      <h1 className='text-xl font-semibold'>Preparing your template...</h1>
      <p className='text-sm text-slate-600'>
        If you just uploaded an invoice, we are reading its design. This can take up to a minute. Please keep this page open.
      </p>
    </main>
  );
}
