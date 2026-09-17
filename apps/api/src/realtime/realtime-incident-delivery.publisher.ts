import { Injectable } from '@nestjs/common';
import {
  IncidentDeliveryPublisher,
  type IncidentAssignmentChangedDelivery,
  type IncidentCreatedDelivery,
  type IncidentLifecycleChangedDelivery,
  type IncidentMessageCreatedDelivery,
  type IncidentPriorityChangedDelivery,
} from '../incidents/incident-delivery.publisher';
import { RealtimeGateway } from './realtime.gateway';

@Injectable()
export class RealtimeIncidentDeliveryPublisher
  extends IncidentDeliveryPublisher
{
  constructor(
    private readonly realtimeGateway:
      RealtimeGateway,
  ) {
    super();
  }

  async publishIncidentCreated(
    delivery: IncidentCreatedDelivery,
  ): Promise<void> {
    this.realtimeGateway
      .publishIncidentInvalidation(
        {
          incidentId:
            delivery.incidentId,
          reason: 'CREATED',
          occurredAt:
            delivery.createdAt,
        },
        {
          touristUserId:
            delivery.touristUserId,
          assignedResponderUserId:
            null,
        },
      );
  }

  async publishIncidentLifecycleChanged(
    delivery:
      IncidentLifecycleChangedDelivery,
  ): Promise<void> {
    this.realtimeGateway
      .publishIncidentInvalidation(
        {
          incidentId:
            delivery.incidentId,
          reason:
            'LIFECYCLE_CHANGED',
          occurredAt:
            delivery.updatedAt,
        },
        {
          touristUserId:
            delivery.touristUserId,
          assignedResponderUserId:
            delivery
              .assignedResponderUserId,
        },
      );
  }

  async publishIncidentMessageCreated(
    delivery:
      IncidentMessageCreatedDelivery,
  ): Promise<void> {
    this.realtimeGateway
      .publishIncidentInvalidation(
        {
          incidentId:
            delivery.incidentId,
          reason:
            'MESSAGE_CREATED',
          occurredAt:
            delivery.createdAt,
        },
        {
          touristUserId:
            delivery.touristUserId,
          assignedResponderUserId:
            null,
        },
        {
          includeIncidentRoom: false,
        },
      );
  }

  async publishIncidentPriorityChanged(
    delivery:
      IncidentPriorityChangedDelivery,
  ): Promise<void> {
    this.realtimeGateway
      .publishIncidentInvalidation(
        {
          incidentId:
            delivery.incidentId,
          reason:
            'PRIORITY_CHANGED',
          occurredAt:
            delivery.updatedAt,
        },
        {
          touristUserId:
            delivery.touristUserId,
          assignedResponderUserId:
            delivery
              .assignedResponderUserId,
        },
      );
  }

  async publishIncidentAssignmentChanged(
    delivery:
      IncidentAssignmentChangedDelivery,
  ): Promise<void> {
    this.realtimeGateway
      .publishIncidentInvalidation(
        {
          incidentId:
            delivery.incidentId,
          reason:
            'ASSIGNMENT_CHANGED',
          occurredAt:
            delivery.updatedAt,
        },
        {
          touristUserId:
            delivery.touristUserId,
          assignedResponderUserId:
            delivery
              .assignedResponderUserId,
          previousAssignedResponderUserId:
            delivery
              .previousAssignedResponderUserId,
        },
      );
  }
}
