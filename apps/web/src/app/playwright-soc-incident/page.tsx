import { notFound } from 'next/navigation';
import {
  IncidentDetailWorkspace,
} from '@/components/soc/incident-detail-workspace';

/*
 * Browser-E2E harness only.
 *
 * Production requests receive the normal not-found response.
 * The authenticated /soc route remains unchanged.
 */
export const dynamic = 'force-dynamic';

export default function SocIncidentPlaywrightHarnessPage() {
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
      <h1>Stage 8 SOC incident test harness</h1>

      <IncidentDetailWorkspace
        incidentId="91000000-0000-4000-8000-000000000001"
        accessTokenForTesting="stage7-soc-playwright-token"
      />
    </main>
  );
}
