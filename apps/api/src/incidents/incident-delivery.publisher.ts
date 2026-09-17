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

export interface IncidentMessageCreatedDelivery {
  incidentId: string;
  touristUserId: string;
  createdAt: string;
}

export interface IncidentPriorityChangedDelivery {
  incidentId: string;
  touristUserId: string;
  assignedResponderUserId: string | null;
  updatedAt: string;
}

export interface IncidentAssignmentChangedDelivery {
  incidentId: string;
  touristUserId: string;
  previousAssignedResponderUserId:
    string | null;
  assignedResponderUserId:
    string | null;
  updatedAt: string;
}

export abstract class IncidentDeliveryPublisher {
  abstract publishIncidentCreated(
    delivery: IncidentCreatedDelivery,
  ): Promise<void>;

  abstract publishIncidentLifecycleChanged(
    delivery: IncidentLifecycleChangedDelivery,
  ): Promise<void>;

  abstract publishIncidentMessageCreated(
    delivery: IncidentMessageCreatedDelivery,
  ): Promise<void>;

  abstract publishIncidentPriorityChanged(
    delivery: IncidentPriorityChangedDelivery,
  ): Promise<void>;

  abstract publishIncidentAssignmentChanged(
    delivery: IncidentAssignmentChangedDelivery,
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

  async publishIncidentMessageCreated(
    _delivery: IncidentMessageCreatedDelivery,
  ): Promise<void> {
    /*
     * Persistence remains authoritative even when
     * optional delivery is unavailable.
     */
  }

  async publishIncidentPriorityChanged(
    _delivery: IncidentPriorityChangedDelivery,
  ): Promise<void> {
    /*
     * Persistence remains authoritative even when
     * optional delivery is unavailable.
     */
  }

  async publishIncidentAssignmentChanged(
    _delivery: IncidentAssignmentChangedDelivery,
  ): Promise<void> {
    /*
     * Persistence remains authoritative even when
     * optional delivery is unavailable.
     */
  }
}
