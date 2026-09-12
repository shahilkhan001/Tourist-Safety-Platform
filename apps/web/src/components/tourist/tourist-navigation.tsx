'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const navigation = [
  {
    href: '/tourist',
    label: 'Dashboard',
  },
  {
    href: '/tourist/emergency-activity',
    label: 'Emergency activity',
  },
  {
    href: '/tourist/emergency-contacts',
    label: 'Emergency contacts',
  },
  {
    href: '/tourist/profile',
    label: 'Profile',
  },
  {
    href: '/tourist/account',
    label: 'Account',
  },
];

export function TouristNavigation() {
  const pathname = usePathname();

  return (
    <nav
      className="app-navigation"
      aria-label="Tourist workspace"
    >
      {navigation.map((item) => {
        const active =
          item.href === '/tourist'
            ? pathname === item.href
            : pathname === item.href ||
              pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={
              active
                ? 'app-navigation__link app-navigation__link--active'
                : 'app-navigation__link'
            }
            aria-current={active ? 'page' : undefined}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
