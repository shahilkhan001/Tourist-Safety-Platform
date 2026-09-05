import Link from 'next/link';
import type { ReactNode } from 'react';
import type { AccountView } from '@/lib/api/accounts';
import { SignOutButton } from '@/components/tourist/sign-out-button';

interface SocShellProps {
  account: AccountView;
  children: ReactNode;
}

export function SocShell({
  account,
  children,
}: SocShellProps) {
  const roleLabel =
    account.user.role === 'SOC_SUPERVISOR'
      ? 'SOC supervisor'
      : 'SOC operator';

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__brand">
          <span
            className="app-header__mark"
            aria-hidden="true"
          >
            TS
          </span>

          <div>
            <strong>Tourist Safety</strong>
            <span>Safety Operations Center</span>
          </div>
        </div>

        <div className="app-header__account">
          <div className="app-header__identity">
            <strong>{roleLabel}</strong>
            {account.user.email ? (
              <span>{account.user.email}</span>
            ) : null}
          </div>

          <SignOutButton />
        </div>
      </header>

      <div className="app-layout">
        <aside className="app-sidebar">
          <nav
            className="app-navigation"
            aria-label="Safety Operations Center"
          >
            <Link
              href="/soc"
              className="app-navigation__link app-navigation__link--active"
              aria-current="page"
            >
              Operations overview
            </Link>
          </nav>

          <div className="app-sidebar__notice">
            <strong>Operational integrity</strong>
            <p>
              Incident, tourist, risk, and responder information
              must only be shown when supplied by implemented
              backend capabilities. Missing data must never be
              interpreted as a safe condition.
            </p>
          </div>
        </aside>

        <main
          id="main-content"
          className="app-main"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
