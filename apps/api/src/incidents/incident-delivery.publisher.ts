import { Injectable } from '@nestjs/common';

export interface IncidentCreatedDelivery {
  incidentId: string;
  touristUserId: string;
  createdAt: string;
}

export abstract class IncidentDeliveryPublisher {
  abstract publishIncidentCreated(
    delivery: IncidentCreatedDelivery,
  ): Promise<void>;
}

@Injectable()
export class NoopIncidentDeliveryPublisher
  extends IncidentDeliveryPublisher
{
  async publishIncidentCreated(
    _delivery: IncidentCreatedDelivery,
  ): Promise<void> {
    /*
     * Stage 7 establishes a persistence-first delivery boundary.
     * Authenticated realtime delivery belongs to Stage 9.
     */
  }
}
