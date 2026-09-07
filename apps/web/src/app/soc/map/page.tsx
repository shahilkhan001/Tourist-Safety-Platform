import type { Metadata } from 'next';
import {
  GoogleIncidentOperationalMap,
} from '@/components/soc/google-incident-operational-map';

export const metadata: Metadata = {
  title: 'Operational Incident Map',
};

export default function SocMapPage() {
  return (
    <div className="app-page">
      <GoogleIncidentOperationalMap />
    </div>
  );
}
