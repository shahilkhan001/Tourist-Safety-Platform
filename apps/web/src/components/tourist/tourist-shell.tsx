import type { ReactNode } from 'react';
import type { AccountView } from '@/lib/api/accounts';
import { SafetyResponsibleUseWarning } from './safety-responsible-use-warning';
import { SignOutButton } from './sign-out-button';
import { TouristNavigation } from './tourist-navigation';

interface TouristShellProps {
  account: AccountView;
  children: ReactNode;
}


export function TouristShell({
  account,
  children,
}: TouristShellProps) {
  const displayName =
    account.profile?.fullName?.trim() ||
    'Tourist';

  return (
    <>
      <SafetyResponsibleUseWarning />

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
            <span>Tourist workspace</span>
          </div>
        </div>

        <div className="app-header__account">
          <div className="app-header__identity">
            <strong>{displayName}</strong>
            {account.user.email ? (
              <span>{account.user.email}</span>
            ) : null}
          </div>

          <SignOutButton />
        </div>
      </header>

      <div className="app-layout">
        <aside className="app-sidebar">
          <TouristNavigation />

          <div className="app-sidebar__notice">
            <strong>Emergency notice</strong>
            <p>
              This engineering platform does not replace
              police, medical, fire, rescue, or disaster
              authorities.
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
    </>
  );
}
