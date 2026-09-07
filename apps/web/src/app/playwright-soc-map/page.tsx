import { notFound } from 'next/navigation';
import {
  GoogleIncidentOperationalMap,
} from '@/components/soc/google-incident-operational-map';

/*
 * Browser-E2E harness only.
 *
 * Production requests receive the normal
 * not-found response. Interactive Google Maps
 * rendering is disabled here so browser tests
 * verify the operational data/UI contract
 * without depending on an external basemap.
 */
export const dynamic = 'force-dynamic';

export default function SocMapPlaywrightHarnessPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return (
    <main
      id="main-content"
      style={{
        maxWidth: '78rem',
        margin: '0 auto',
        padding: '2rem',
      }}
    >
      <h1>
        Stage 8 SOC map test harness
      </h1>

      <GoogleIncidentOperationalMap
        accessTokenForTesting="stage7-soc-playwright-token"
        disableInteractiveMapForTesting
        incidentDetailHrefForTesting="/playwright-soc-incident"
      />
    </main>
  );
}
