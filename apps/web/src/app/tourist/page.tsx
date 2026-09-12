import type { Metadata } from 'next';
import {
  LocationSafetyPanel,
} from '@/components/tourist/location-safety-panel';
import {
  SosPanel,
} from '@/components/tourist/sos-panel';

export const metadata: Metadata = {
  title: 'Tourist dashboard',
};

export default function TouristDashboardPage() {
  return (
    <div className="app-page tourist-dashboard">
      <header className="tourist-dashboard__header">
        <div>
          <span className="app-page__eyebrow">
            Tourist safety center
          </span>

          <h1>Your safety dashboard</h1>

          <p>
            Check your location-aware safety status,
            request assistance when needed, and share
            important updates for an active incident.
          </p>
        </div>
      </header>

      <SosPanel
        safetyOverview={
          <LocationSafetyPanel />
        }
      />
    </div>
  );
}
