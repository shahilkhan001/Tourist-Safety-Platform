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
            Review persisted SOS incidents across
            acknowledgement, triage, assignment,
            response, resolution, and closure.
            Open an incident to inspect its
            authoritative timeline and record the
            backend-permitted next action.
          </p>
        </div>
      </header>

      <IncidentQueue />
    </div>
  );
}
