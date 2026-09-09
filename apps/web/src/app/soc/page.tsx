import type { Metadata } from 'next';
import {
  IncidentQueue,
} from '@/components/soc/incident-queue';

export const metadata: Metadata = {
  title: 'Safety Operations Center',
};

export default function SocOverviewPage() {
  return (
    <div className="app-page soc-dashboard">
      <header className="app-page__header">
        <div>
          <span className="app-page__eyebrow">
            Safety Operations Center
          </span>

          <h1>Operations overview</h1>

          <p>
            Monitor SOS incidents and move each record through
            its backend-permitted operational lifecycle.
          </p>
        </div>
      </header>

      <IncidentQueue />
    </div>
  );
}
