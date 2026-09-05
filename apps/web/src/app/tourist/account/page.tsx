import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountDeletionPanel } from '@/components/tourist/account-deletion-panel';
import { readServerApplicationAccount } from '@/lib/auth/server-account';

export const metadata: Metadata = {
  title: 'Account',
};

export default async function TouristAccountPage() {
  const resolvedAccount =
    await readServerApplicationAccount();

  if (!resolvedAccount) {
    redirect('/auth/login');
  }

  const { account } = resolvedAccount;

  return (
    <div className="app-page">
      <header className="app-page__header">
        <div>
          <span className="app-page__eyebrow">
            Account settings
          </span>
          <h1>Account</h1>
          <p>
            Review your authenticated account and manage
            account lifecycle actions.
          </p>
        </div>
      </header>

      <div className="account-settings-stack">
        <section
          className="account-summary-card"
          aria-labelledby="account-summary-title"
        >
          <div className="app-form-card__heading">
            <h2 id="account-summary-title">
              Account information
            </h2>
            <p>
              These values come from the authenticated
              application account.
            </p>
          </div>

          <dl className="account-summary-list">
            <div>
              <dt>Email address</dt>
              <dd>
                {account.user.email ??
                  'No email address available'}
              </dd>
            </div>

            <div>
              <dt>Account type</dt>
              <dd>Tourist</dd>
            </div>

            <div>
              <dt>Status</dt>
              <dd>
                {account.user.status === 'ACTIVE'
                  ? 'Active'
                  : account.user.status}
              </dd>
            </div>
          </dl>
        </section>

        <AccountDeletionPanel
          email={account.user.email}
        />
      </div>
    </div>
  );
}
