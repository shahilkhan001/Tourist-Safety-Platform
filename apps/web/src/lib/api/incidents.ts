import { apiRequest } from './client';

export type IncidentType = 'SOS';

export type IncidentStatus =
  | 'REPORTED'
  | 'ACKNOWLEDGED';

export type IncidentLocationSource =
  | 'SOS_SUBMISSION'
  | 'CURRENT_LOCATION';

export interface IncidentLocationView {
  latitude: number;
  longitude: number;
  accuracyM: number;
  capturedAt: string;
  source: IncidentLocationSource;
}

export interface IncidentAcknowledgementView {
  acknowledgedAt: string;
  acknowledgedByUserId: string;
}

export interface IncidentView {
  id: string;
  clientRequestId: string;
  incidentType: IncidentType;
  status: IncidentStatus;
  location: IncidentLocationView | null;
  acknowledgement:
    | IncidentAcknowledgementView
    | null;
  createdAt: string;
  updatedAt: string;
}

export interface SocIncidentView
  extends IncidentView {
  touristUserId: string;
}

export interface SosLocationInput {
  latitude: number;
  longitude: number;
  accuracyM: number;
  capturedAt: string;
}

export interface CreateSosInput {
  clientRequestId: string;
  location?: SosLocationInput;
}

export interface SosSubmissionView {
  created: boolean;
  incident: IncidentView;
}

export interface IncidentAcknowledgementResultView {
  changed: boolean;
  incident: SocIncidentView;
}

export async function submitSos(
  input: CreateSosInput,
  accessToken: string,
): Promise<SosSubmissionView> {
  return apiRequest<SosSubmissionView>(
    '/api/v1/sos',
    {
      method: 'POST',
      accessToken,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    },
  );
}

export async function listMyIncidents(
  accessToken: string,
): Promise<IncidentView[]> {
  return apiRequest<IncidentView[]>(
    '/api/v1/incidents/me',
    {
      accessToken,
    },
  );
}

export async function listSocIncidents(
  accessToken: string,
): Promise<SocIncidentView[]> {
  return apiRequest<SocIncidentView[]>(
    '/api/v1/soc/incidents',
    {
      accessToken,
    },
  );
}

export async function acknowledgeSocIncident(
  incidentId: string,
  accessToken: string,
): Promise<IncidentAcknowledgementResultView> {
  return apiRequest<IncidentAcknowledgementResultView>(
    `/api/v1/soc/incidents/${incidentId}/acknowledge`,
    {
      method: 'POST',
      accessToken,
    },
  );
}
