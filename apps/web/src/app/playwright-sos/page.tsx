import { notFound } from 'next/navigation';
import {
  SosPanel,
} from '@/components/tourist/sos-panel';

/*
 * Browser-E2E harness only.
 *
 * Production requests receive the normal not-found response.
 * The authenticated /tourist route remains unchanged.
 */
export const dynamic = 'force-dynamic';

export default function SosPlaywrightHarnessPage() {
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
      <h1>Stage 7 Tourist SOS test harness</h1>

      <SosPanel
        accessTokenForTesting="stage7-tourist-playwright-token"
      />
    </main>
  );
}
