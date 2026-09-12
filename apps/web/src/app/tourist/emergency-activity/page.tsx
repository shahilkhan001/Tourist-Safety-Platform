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
            Review your SOS reports and their persisted
            platform status without crowding your main
            safety dashboard.
          </p>
        </div>
      </header>

      <EmergencyActivityPanel />
    </div>
  );
}
