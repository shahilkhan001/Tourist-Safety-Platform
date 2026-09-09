import { notFound } from 'next/navigation';
import {
  IncidentQueue,
} from '@/components/soc/incident-queue';

/*
 * Stage 9 browser-E2E harness only.
 *
 * Production requests receive not-found. Synthetic authentication
 * and the isolated realtime endpoint are available only through
 * development-only test seams.
 */
export const dynamic = 'force-dynamic';

export default function SocRealtimePlaywrightHarnessPage() {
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
      <h1>
        Stage 9 SOC realtime test harness
      </h1>

      <IncidentQueue
        accessTokenForTesting="stage9-soc-playwright-token"
        incidentDetailHrefForTesting="/playwright-soc-incident"
        enableRealtimeForTesting
        realtimeBaseUrlForTesting="http://127.0.0.1:3109"
      />
    </main>
  );
}
