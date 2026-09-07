import { notFound } from 'next/navigation';
import {
  IncidentQueue,
} from '@/components/soc/incident-queue';

/*
 * Browser-E2E harness only.
 *
 * Production requests receive the normal not-found response.
 * The authenticated /soc route remains unchanged.
 */
export const dynamic = 'force-dynamic';

export default function SocPlaywrightHarnessPage() {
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
      <h1>Stage 8 SOC test harness</h1>

      <IncidentQueue
        accessTokenForTesting="stage7-soc-playwright-token"
        incidentDetailHrefForTesting="/playwright-soc-incident"
      />
    </main>
  );
}
