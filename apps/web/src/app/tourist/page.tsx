import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Tourist dashboard',
};

export default function TouristDashboardPage() {
  return (
    <div className="app-page">
      <header className="app-page__header">
        <div>
          <span className="app-page__eyebrow">
            Tourist dashboard
          </span>
          <h1>Your safety workspace</h1>
          <p>
            Access your tourist profile and account settings from
            this authenticated workspace. Safety monitoring,
            incidents, SOS, advisories, and digital identity
            features will be introduced in their respective
            implementation stages.
          </p>
        </div>
      </header>

      <section
        className="app-empty-state"
        aria-labelledby="dashboard-foundation-title"
      >
        <div
          className="app-empty-state__mark"
          aria-hidden="true"
        >
          TS
        </div>

        <div>
          <h2 id="dashboard-foundation-title">
            Tourist workspace ready
          </h2>
          <p>
            Your authenticated application shell is active. No
            operational safety status is being inferred or shown
            until the corresponding platform capabilities are
            implemented.
          </p>
        </div>
      </section>
    </div>
  );
}
