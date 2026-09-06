import type { Metadata } from 'next';
import {
  LocationSafetyPanel,
} from '@/components/tourist/location-safety-panel';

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

          <h1>Safety status</h1>

          <p>
            Check mapped location coverage and receive
            geofence warnings while you choose to share
            your browser location.
          </p>
        </div>
      </header>

      <LocationSafetyPanel />
    </div>
  );
}
