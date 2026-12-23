import Link from 'next/link';

export const ICONS = {
  home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z',
  invoice: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7',
  plus: 'M12 5v14M5 12h14',
  layers: 'M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6',
  clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  calendar: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  chevron: 'M9 5l7 7-7 7',
};

export function Icon({ name, size = 22 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg aria-hidden='true' viewBox='0 0 24 24' width={size} height={size} fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'>
      <path d={ICONS[name]} />
    </svg>
  );
}

const ITEMS = [
  { href: '/dashboard', label: 'Home', icon: 'home' },
  { href: '/invoices', label: 'Invoices', icon: 'invoice' },
  { href: '/create', label: 'Create', icon: 'plus' },
  { href: '/copy', label: 'My invoice', icon: 'layers' },
  { href: '/settings', label: 'Settings', icon: 'settings' },
] as const;

// Bottom bar on phones, side bar on wide screens.
export function AppNav({ active }: { active: string }) {
  return (
    <nav aria-label='Main' className='fixed inset-x-0 bottom-0 z-40 rounded-t-3xl border-t border-slate-200 bg-white px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(18,20,58,0.06)] md:inset-y-0 md:right-auto md:w-56 md:rounded-none md:border-r md:border-t-0 md:shadow-none'>
      <p className='hidden px-4 py-6 text-lg font-bold text-blue-700 md:block'>Invoice AI</p>
      <ul className='grid grid-cols-5 gap-1 py-2 md:block md:space-y-1'>
        {ITEMS.map((item) => {
          const on = active === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={on ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-medium md:flex-row md:justify-start md:gap-3 md:px-3 md:text-sm ${on ? 'bg-blue-50 text-blue-600' : 'text-slate-500'}`}
              >
                <span className={item.href === '/create' ? 'flex size-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md' : ''}>
                  <Icon name={item.icon} />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
