import type { Metadata } from 'next';
import {
  EmergencyActivityPanel,
} from '@/components/tourist/emergency-activity-panel';

export const metadata: Metadata = {
  title: 'Emergency activity',
};

export default function TouristEmergencyActivityPage() {
  return (
    <div className="app-page tourist-emergency-activity-page">
      <header className="app-page__header">
        <div>
          <span className="app-page__eyebrow">
            Safety record
          </span>

          <h1>Emergency activity</h1>

          <p>
            Your SOS reports, messages, and incident details
            remain stored with your Safety Operations record
            and are available here for your reference.
          </p>
        </div>
      </header>

      <EmergencyActivityPanel />
    </div>
  );
}
