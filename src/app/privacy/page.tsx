import { ui } from '@/components/ui';

export const metadata = { title: 'Privacy Policy - Invoice AI' };

const SECTIONS: [string, string][] = [
  ['What we collect', 'Your sign-in details (name, email), your business name, phone, address and logo, the invoices and images you upload, the invoices you create (including customer details and amounts) and signatures.'],
  ['Why we use it', 'To sign you in, copy your invoice design, fill in and save your invoices, and let people check an invoice by its QR code.'],
  ['Services we use', 'Clerk handles sign-in, Supabase stores data, Vercel hosts the app and Google Gemini reads the images and files you upload. These services may process data outside Nigeria. While we use the free Gemini service, Google may use uploaded content to improve its products and people at Google may review it.'],
  ['Who can see an invoice', 'Anyone who has an invoice\'s QR code or link can see the whole invoice, including customer details and signatures. Share it only with people who should see it.'],
  ['Your customers', 'Only enter a customer\'s details or signature with their permission.'],
  ['Keeping and deleting', 'We keep your data while you use the app. Voiding an invoice does not delete it. You can ask us to see, correct or delete your data.'],
  ['Contact', 'jahswillomenazu@gmail.com'],
];

export default function PrivacyPage() {
  return (
    <main className='mx-auto max-w-2xl p-4'>
      <div className={ui.card}>
        <h1 className='text-2xl font-semibold'>Privacy Policy</h1>
        <p className='mt-1 text-sm text-slate-500'>Last updated: 23 December 2026</p>
        {SECTIONS.map(([title, text]) => (
          <section key={title} className='mt-4'>
            <h2 className='font-semibold'>{title}</h2>
            <p className='mt-1 text-sm text-slate-700'>{text}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
