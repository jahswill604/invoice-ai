'use client';

import { usePathname } from 'next/navigation';
import { AppNav } from './app-nav';

// Adds the navigation to signed-in pages. The dashboard draws its own.
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const active =
    path === '/create' || path.startsWith('/copy/new') ? '/create'
    : path.startsWith('/copy/saved') || path.startsWith('/invoices') ? '/invoices'
    : path.startsWith('/copy') ? '/copy'
    : path.startsWith('/settings') ? '/settings'
    : null;
  if (!active) return <>{children}</>;
  return (
    <div className='pb-28 md:pb-0 md:pl-56 print:p-0'>
      <div className='print:hidden'>
        <AppNav active={active} />
      </div>
      {children}
    </div>
  );
}
