'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface NavigationItem {
  href: string;
  label: string;
  isActive: (
    pathname: string,
  ) => boolean;
}

const items: NavigationItem[] = [
  {
    href: '/soc',
    label: 'Operations overview',
    isActive: (pathname) =>
      pathname === '/soc' ||
      pathname.startsWith(
        '/soc/incidents/',
      ),
  },
  {
    href: '/soc/map',
    label: 'Operational map',
    isActive: (pathname) =>
      pathname === '/soc/map' ||
      pathname.startsWith(
        '/soc/map/',
      ),
  },
  {
    href: '/soc/responders',
    label: 'Responders',
    isActive: (pathname) =>
      pathname === '/soc/responders' ||
      pathname.startsWith(
        '/soc/responders/',
      ),
  },
];

export function SocNavigation() {
  const pathname = usePathname();

  return (
    <nav
      className="app-navigation"
      aria-label="Safety Operations Center"
    >
      {items.map((item) => {
        const active =
          item.isActive(pathname);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={
              active
                ? 'app-navigation__link app-navigation__link--active'
                : 'app-navigation__link'
            }
            aria-current={
              active
                ? 'page'
                : undefined
            }
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
