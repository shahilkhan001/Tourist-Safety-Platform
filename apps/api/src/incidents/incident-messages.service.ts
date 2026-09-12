import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  DataSource,
  type EntityManager,
} from 'typeorm';
import {
  UserRole,
} from '../accounts/account.enums';
import { IncidentAttachment } from './entities/incident-attachment.entity';
import { IncidentMessage } from './entities/incident-message.entity';
import { Incident } from './entities/incident.entity';
import {
  IncidentMessageType,
} from './incident-message.enums';
import {
  IncidentDeliveryPublisher,
} from './incident-delivery.publisher';
import {
  IncidentStatus,
} from './incident.enums';
import type {
  CreateIncidentTextMessageInput,
  ListIncidentMessagesQuery,
} from './incident-input.schemas';
import type {
  CreateIncidentMessageResultView,
  IncidentAttachmentView,
  IncidentMessageHistoryView,
  IncidentMessageView,
} from './incident.types';

@Injectable()
export class IncidentMessagesService {
  private readonly logger =
    new Logger(IncidentMessagesService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly deliveryPublisher:
      IncidentDeliveryPublisher,
  ) {}

  async listMessages(
    incidentId: string,
    userId: string,
    role: UserRole,
    query: ListIncidentMessagesQuery,
  ): Promise<IncidentMessageHistoryView> {
    const incident =
      await this.dataSource
        .getRepository(Incident)
        .findOne({
          where: {
            id: incidentId,
          },
        });

    this.assertIncidentAccess(
      incident,
      userId,
      role,
    );

    const messageRepository =
      this.dataSource.getRepository(
        IncidentMessage,
      );

    let cursor:
      | IncidentMessage
      | null = null;

    if (query.before) {
      cursor =
        await messageRepository.findOne({
          where: {
            id: query.before,
            incidentId,
          },
        });

      if (!cursor) {
        throw new BadRequestException(
          'Invalid incident message history cursor.',
        );
      }
    }

    const builder =
      messageRepository
        .createQueryBuilder('message')
        .leftJoinAndSelect(
          'message.senderUser',
          'senderUser',
        )
        .leftJoinAndSelect(
          'message.attachment',
          'attachment',
        )
        .where(
          'message.incident_id = :incidentId',
          {
            incidentId,
          },
        );

    if (cursor) {
      builder.andWhere(
        `(
          message.created_at < :cursorCreatedAt
          OR (
            message.created_at = :cursorCreatedAt
            AND message.id < :cursorId
          )
        )`,
        {
          cursorCreatedAt:
            cursor.createdAt,
          cursorId:
            cursor.id,
        },
      );
    }

    const rows =
      await builder
        .orderBy(
          'message.created_at',
          'DESC',
        )
        .addOrderBy(
          'message.id',
          'DESC',
        )
        .take(query.limit + 1)
        .getMany();

    const hasMore =
      rows.length > query.limit;

    const page =
      hasMore
        ? rows.slice(0, query.limit)
        : rows;

    const nextCursor =
      hasMore
        ? page.at(-1)?.id ?? null
        : null;

    return {
      messages:
        page
          .reverse()
          .map((message) =>
            this.toMessageView(message),
          ),
      nextCursor,
    };
  }

  async createTextMessage(
    incidentId: string,
    senderUserId: string,
    senderRole: UserRole,
    input: CreateIncidentTextMessageInput,
  ): Promise<CreateIncidentMessageResultView> {
    const result =
      await this.dataSource.transaction(
        async (manager) =>
          this.createTextMessageTransaction(
            manager,
            incidentId,
            senderUserId,
            senderRole,
            input,
          ),
      );

    if (result.created) {
      try {
        await this.deliveryPublisher
          .publishIncidentMessageCreated({
            incidentId:
              result.incident.id,
            touristUserId:
              result.incident
                .touristUserId,
            createdAt:
              result.message.createdAt
                .toISOString(),
          });
      } catch {
        this.logger.warn(
          `Incident message delivery publication failed after persistence for message ${result.message.id}.`,
        );
      }
    }

    return {
      created: result.created,
      message:
        this.toMessageView(
          result.message,
        ),
    };
  }

  private async createTextMessageTransaction(
    manager: EntityManager,
    incidentId: string,
    senderUserId: string,
    senderRole: UserRole,
    input: CreateIncidentTextMessageInput,
  ): Promise<{
    incident: Incident;
    message: IncidentMessage;
    created: boolean;
  }> {
    const incidentRepository =
      manager.getRepository(Incident);

    /*
     * Locking the incident serializes message
     * creation for this incident. This makes
     * clientMessageId retry handling deterministic
     * without relying only on a unique-index race.
     */
    const incident =
      await incidentRepository.findOne({
        where: {
          id: incidentId,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

    this.assertIncidentAccess(
      incident,
      senderUserId,
      senderRole,
    );

    this.assertCanCreateText(
      senderRole,
    );

    const messageRepository =
      manager.getRepository(
        IncidentMessage,
      );

    const existing =
      await messageRepository.findOne({
        where: {
          incidentId,
          senderUserId,
          clientMessageId:
            input.clientMessageId,
        },
        relations: {
          senderUser: true,
          attachment: true,
        },
      });

    /*
     * A retry remains idempotent even if the
     * incident was closed after the original
     * message was persisted.
     */
    if (existing) {
      if (
        existing.type !==
          IncidentMessageType.TEXT ||
        existing.textContent !== input.text
      ) {
        throw new ConflictException(
          'clientMessageId was already used with different message content.',
        );
      }

      return {
        incident: incident!,
        message: existing,
        created: false,
      };
    }

    if (
      incident!.status ===
      IncidentStatus.CLOSED
    ) {
      throw new ConflictException(
        'Closed incidents are read-only and cannot receive new messages.',
      );
    }

    const message =
      messageRepository.create({
        incidentId,
        senderUserId,
        clientMessageId:
          input.clientMessageId,
        type:
          IncidentMessageType.TEXT,
        textContent: input.text,
        attachmentId: null,
      });

    const saved =
      await messageRepository.save(
        message,
      );

    /*
     * Load the sender relation because API views
     * expose the sender role, not just an opaque ID.
     */
    const loaded =
      await messageRepository.findOne({
        where: {
          id: saved.id,
        },
        relations: {
          senderUser: true,
          attachment: true,
        },
      });

    if (!loaded) {
      throw new Error(
        'Persisted incident message could not be reloaded.',
      );
    }

    return {
      incident: incident!,
      message: loaded,
      created: true,
    };
  }

  private assertIncidentAccess(
    incident: Incident | null,
    userId: string,
    role: UserRole,
  ): asserts incident is Incident {
    if (!incident) {
      throw new NotFoundException(
        'Incident was not found.',
      );
    }

    if (this.isSocRole(role)) {
      return;
    }

    if (
      role === UserRole.TOURIST &&
      incident.touristUserId === userId
    ) {
      return;
    }

    /*
     * Return not-found rather than confirming
     * another user's incident exists.
     */
    throw new NotFoundException(
      'Incident was not found.',
    );
  }

  private assertCanCreateText(
    role: UserRole,
  ): void {
    if (
      role === UserRole.TOURIST ||
      this.isSocRole(role)
    ) {
      return;
    }

    throw new ForbiddenException(
      'This role cannot create incident messages.',
    );
  }

  private isSocRole(
    role: UserRole,
  ): boolean {
    return (
      role === UserRole.SOC_OPERATOR ||
      role === UserRole.SOC_SUPERVISOR
    );
  }

  private toMessageView(
    message: IncidentMessage,
  ): IncidentMessageView {
    if (!message.senderUser) {
      throw new Error(
        'Incident message sender relation was not loaded.',
      );
    }

    return {
      id: message.id,
      incidentId:
        message.incidentId,
      senderUserId:
        message.senderUserId,
      senderRole:
        message.senderUser.role,
      clientMessageId:
        message.clientMessageId,
      type: message.type,
      textContent:
        message.textContent,
      attachment:
        message.attachment
          ? this.toAttachmentView(
              message.attachment,
            )
          : null,
      createdAt:
        message.createdAt
          .toISOString(),
    };
  }

  private toAttachmentView(
    attachment: IncidentAttachment,
  ): IncidentAttachmentView {
    return {
      id: attachment.id,
      mediaType:
        attachment.mediaType,
      mimeType:
        attachment.mimeType,
      sizeBytes:
        attachment.sizeBytes,
      durationMs:
        attachment.durationMs,
      createdAt:
        attachment.createdAt
          .toISOString(),
    };
  }
}
