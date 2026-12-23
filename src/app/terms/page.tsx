import { ui } from '@/components/ui';

export const metadata = { title: 'Terms of Use - Invoice AI' };

const SECTIONS: [string, string][] = [
  ['The service', 'Invoice AI helps businesses copy their invoice design, create invoices and share them with a QR code. It is an early version and may have mistakes or downtime.'],
  ['Check before you save', 'The app uses AI to read uploads. It can get names, figures and layout wrong. You are responsible for checking every invoice before saving or sending it.'],
  ['What a QR check means', 'It shows that an invoice was saved in this app. It does not prove that payment was made or that the business or its claims are genuine.'],
  ['Your responsibilities', 'Use your own business details and only upload material and signatures you are allowed to use. Do not create false or misleading invoices.'],
  ['Your records', 'Keep your own copies of important invoices, and meet your own tax and record-keeping duties.'],
  ['Accounts', 'Keep your sign-in safe. We may suspend accounts used for fraud or abuse.'],
  ['Changes and contact', 'We may update these terms. Contact: jahswillomenazu@gmail.com'],
];

export default function TermsPage() {
  return (
    <main className='mx-auto max-w-2xl p-4'>
      <div className={ui.card}>
        <h1 className='text-2xl font-semibold'>Terms of Use</h1>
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
