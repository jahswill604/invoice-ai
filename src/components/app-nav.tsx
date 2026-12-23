import Link from 'next/link';

const ITEMS = [
  { href: '/dashboard', label: 'Home', icon: 'M3 11l9-8 9 8M5 10v10h14V10' },
  { href: '/invoices', label: 'Invoices', icon: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7' },
  { href: '/create', label: 'Create', icon: 'M12 5v14M5 12h14' },
  { href: '/copy', label: 'My invoice', icon: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5' },
  { href: '/settings', label: 'Settings', icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6' },
];

// Bottom bar on phones, side bar on wide screens.
export function AppNav({ active }: { active: string }) {
  return (
    <nav aria-label='Main' className='fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-56 md:border-r md:border-t-0'>
      <p className='hidden px-5 py-6 text-lg font-bold text-blue-700 md:block'>Invoice AI</p>
      <ul className='grid grid-cols-5 md:block md:space-y-1 md:px-3'>
        {ITEMS.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active === item.href ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:text-sm ${active === item.href ? 'text-blue-600 md:bg-blue-50' : 'text-slate-500'}`}
            >
              <span className={item.href === '/create' ? 'rounded-xl bg-blue-600 p-1.5 text-white' : 'p-0.5'}>
                <svg aria-hidden='true' viewBox='0 0 24 24' width='20' height='20' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'>
                  <path d={item.icon} />
                </svg>
              </span>
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
