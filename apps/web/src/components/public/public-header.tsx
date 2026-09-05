'use client';

import Link from 'next/link';
import {
  usePathname,
  useRouter,
} from 'next/navigation';
import {
  useEffect,
  useRef,
  type MouseEvent,
} from 'react';

const navigation = [
  { href: '/', label: 'Home' },
  { href: '/safety', label: 'Safety guide' },
  {
    href: '/emergency',
    label: 'Emergency guidance',
  },
];

export function PublicHeader() {
  const pathname = usePathname();
  const router = useRouter();

  const pendingScrollPath =
    useRef<string | null>(null);

  useEffect(() => {
    if (pendingScrollPath.current !== pathname) {
      return;
    }

    pendingScrollPath.current = null;

    requestAnimationFrame(() => {
      scrollToDestination(pathname, 'auto');
    });
  }, [pathname]);

  function scrollToDestination(
    href: string,
    behavior: ScrollBehavior,
  ) {
    if (href === '/') {
      document
        .getElementById('home-hero')
        ?.scrollIntoView({
          behavior,
          block: 'start',
        });

      return;
    }

    if (
      href === '/auth/login' ||
      href === '/auth/register'
    ) {
      document
        .getElementById('auth-content')
        ?.scrollIntoView({
          behavior,
          block: 'start',
        });

      return;
    }

    window.scrollTo({
      top: 0,
      behavior,
    });
  }

  function handleNavigation(
    event: MouseEvent<HTMLAnchorElement>,
    href: string,
  ) {
    /*
     * Preserve normal browser behaviour for modified clicks,
     * such as Ctrl/Cmd-click to open a new tab.
     */
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();

    if (pathname === href) {
      scrollToDestination(href, 'smooth');
      return;
    }

    pendingScrollPath.current = href;

    router.push(href, {
      scroll: false,
    });
  }

  if (
    pathname.startsWith('/tourist') ||
    pathname.startsWith('/soc')
  ) {
    return null;
  }

  return (
    <header className="site-header">
      <div className="site-container site-header__inner">
        <Link
          className="brand"
          href="/"
          aria-label="Tourist Safety Platform home"
          onClick={(event) =>
            handleNavigation(event, '/')
          }
        >
          <span
            className="brand__mark"
            aria-hidden="true"
          >
            TS
          </span>

          <span className="brand__copy">
            <strong>Tourist Safety</strong>
            <span>
              Monitoring & Incident Response
            </span>
          </span>
        </Link>

        <div className="site-header__right">
          <nav
            className="public-nav"
            aria-label="Primary navigation"
          >
            {navigation.map((item) => {
              const active =
                pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={
                    active ? 'page' : undefined
                  }
                  onClick={(event) =>
                    handleNavigation(
                      event,
                      item.href,
                    )
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div
            className="header-actions"
            aria-label="Account actions"
          >
            <Link
              className="header-sign-in"
              href="/auth/login"
              aria-current={
                pathname === '/auth/login'
                  ? 'page'
                  : undefined
              }
              onClick={(event) =>
                handleNavigation(
                  event,
                  '/auth/login',
                )
              }
            >
              Sign in
            </Link>

            <Link
              className="button button--primary header-register"
              href="/auth/register"
              aria-current={
                pathname === '/auth/register'
                  ? 'page'
                  : undefined
              }
              onClick={(event) =>
                handleNavigation(
                  event,
                  '/auth/register',
                )
              }
            >
              Create account
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
