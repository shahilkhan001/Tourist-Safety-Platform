import type { Metadata } from 'next';
import {
  ResponderManagement,
} from '@/components/soc/responder-management';

export const metadata: Metadata = {
  title: 'Responder Operations',
};

export default function SocRespondersPage() {
  return (
    <div className="app-page">
      <header className="app-page__header">
        <div>
          <span className="app-page__eyebrow">
            Safety Operations Center
          </span>

          <h1>Responders</h1>

          <p>
            Manage responder readiness independently
            from individual incident assignments.
          </p>
        </div>
      </header>

      <ResponderManagement />
    </div>
  );
}
