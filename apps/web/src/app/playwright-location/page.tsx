import { notFound } from 'next/navigation';
import {
  LocationSafetyPanel,
} from '@/components/tourist/location-safety-panel';

/*
 * Browser-E2E harness only.
 *
 * Production requests always receive the application's
 * normal not-found response. The real /tourist route and its
 * authentication/authorization boundary are unchanged.
 */
export const dynamic = 'force-dynamic';

export default function LocationPlaywrightHarnessPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return (
    <main
      id="main-content"
      style={{
        maxWidth: '72rem',
        margin: '0 auto',
        padding: '2rem',
      }}
    >
      <h1>Location safety test harness</h1>

      <LocationSafetyPanel
        accessTokenForTesting="stage6-playwright-token"
      />
    </main>
  );
}
