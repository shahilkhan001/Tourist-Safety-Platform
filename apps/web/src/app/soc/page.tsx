import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { readServerApplicationAccount } from '@/lib/auth/server-account';

export const metadata: Metadata = {
  title: 'Safety Operations Center',
};

export default async function SocOverviewPage() {
  const resolvedAccount =
    await readServerApplicationAccount();

  if (!resolvedAccount) {
    redirect('/auth/login');
  }

  const { account } = resolvedAccount;

  const roleLabel =
    account.user.role === 'SOC_SUPERVISOR'
      ? 'SOC supervisor'
      : 'SOC operator';

  return (
    <div className="app-page">
      <header className="app-page__header">
        <div>
          <span className="app-page__eyebrow">
            Safety Operations Center
          </span>
          <h1>Operations overview</h1>
          <p>
            Authenticated workspace for incident monitoring,
            risk-zone operations, responder coordination, and
            safety advisories as those capabilities are
            implemented in subsequent stages.
          </p>
        </div>
      </header>

      <section
        className="app-empty-state"
        aria-labelledby="soc-foundation-title"
      >
        <div
          className="app-empty-state__mark"
          aria-hidden="true"
        >
          SOC
        </div>

        <div>
          <h2 id="soc-foundation-title">
            Operations workspace ready
          </h2>
          <p>
            You are authenticated as {roleLabel}. No incident
            totals, active-risk conditions, responder states, or
            other operational statistics are shown until the
            corresponding backend capabilities provide them.
          </p>
        </div>
      </section>
    </div>
  );
}
