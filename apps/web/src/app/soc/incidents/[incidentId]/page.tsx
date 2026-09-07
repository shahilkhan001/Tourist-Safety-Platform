'use client';

import {
  useParams,
  useSearchParams,
} from 'next/navigation';
import {
  IncidentDetailWorkspace,
} from '@/components/soc/incident-detail-workspace';

export default function SocIncidentPage() {
  const params = useParams<{
    incidentId: string;
  }>();

  const searchParams =
    useSearchParams();

  const returnContext =
    searchParams.get('from') === 'map'
      ? 'map'
      : 'queue';

  return (
    <div className="app-page">
      <IncidentDetailWorkspace
        incidentId={params.incidentId}
        returnContext={returnContext}
      />
    </div>
  );
}
