import type { Metadata } from 'next';
import {
  IncidentQueue,
} from '@/components/soc/incident-queue';

export const metadata: Metadata = {
  title: 'Safety Operations Center',
};

export default function SocOverviewPage() {
  return (
    <div className="app-page">
      <header className="app-page__header">
        <div>
          <span className="app-page__eyebrow">
            Safety Operations Center
          </span>

          <h1>Operations overview</h1>

          <p>
            Review persisted SOS incidents and
            record Safety Operations Center
            acknowledgement. Full incident
            triage, assignment, and resolution
            workflows are introduced in later
            stages.
          </p>
        </div>
      </header>

      <IncidentQueue />
    </div>
  );
}
