import { Injectable } from '@nestjs/common';

export interface IncidentCreatedDelivery {
  incidentId: string;
  touristUserId: string;
  createdAt: string;
}

export interface IncidentLifecycleChangedDelivery {
  incidentId: string;
  touristUserId: string;
  assignedResponderUserId: string | null;
  updatedAt: string;
}

export abstract class IncidentDeliveryPublisher {
  abstract publishIncidentCreated(
    delivery: IncidentCreatedDelivery,
  ): Promise<void>;

  abstract publishIncidentLifecycleChanged(
    delivery: IncidentLifecycleChangedDelivery,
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
     * Persistence remains authoritative even when
     * optional delivery is unavailable.
     */
  }

  async publishIncidentLifecycleChanged(
    _delivery: IncidentLifecycleChangedDelivery,
  ): Promise<void> {
    /*
     * Persistence remains authoritative even when
     * optional delivery is unavailable.
     */
  }
}
