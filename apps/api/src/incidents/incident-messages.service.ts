import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  randomUUID,
} from 'node:crypto';
import {
  DataSource,
  type EntityManager,
} from 'typeorm';
import {
  UserRole,
} from '../accounts/account.enums';
import {
  PrivateObjectStorage,
  PrivateObjectStorageError,
} from '../storage/private-object-storage';
import { IncidentAttachment } from './entities/incident-attachment.entity';
import { IncidentMessage } from './entities/incident-message.entity';
import { Incident } from './entities/incident.entity';
import {
  IncidentAttachmentMediaType,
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
  CreateIncidentVoiceMessageInput,
  ListIncidentMessagesQuery,
} from './incident-input.schemas';
import type {
  CreateIncidentMessageResultView,
  IncidentAttachmentView,
  IncidentMessageHistoryView,
  IncidentMessageView,
  IncidentVoicePlaybackView,
} from './incident.types';
import {
  VoiceIncidentMediaValidationError,
  VoiceIncidentMediaValidator,
  type ValidatedVoiceIncidentMedia,
} from './voice-incident-media.validator';

export interface IncidentVoiceUploadInput {
  bytes: Uint8Array;
  declaredMimeType: string;
}

const VOICE_PLAYBACK_TTL_SECONDS = 120;

@Injectable()
export class IncidentMessagesService {
  private readonly logger =
    new Logger(IncidentMessagesService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly deliveryPublisher:
      IncidentDeliveryPublisher,
    private readonly privateObjectStorage:
      PrivateObjectStorage,
    private readonly voiceMediaValidator:
      VoiceIncidentMediaValidator,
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

  async createVoiceMessage(
    incidentId: string,
    senderUserId: string,
    senderRole: UserRole,
    input: CreateIncidentVoiceMessageInput,
    upload: IncidentVoiceUploadInput,
  ): Promise<CreateIncidentMessageResultView> {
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
      senderUserId,
      senderRole,
    );

    this.assertCanCreateVoice(
      senderRole,
    );

    const media =
      await this.validateVoiceMedia(
        upload,
      );

    const existing =
      await this.findExistingClientMessage(
        this.dataSource.manager,
        incidentId,
        senderUserId,
        input.clientMessageId,
      );

    if (existing) {
      this.assertVoiceRetryMatches(
        existing,
        media.contentSha256,
      );

      return {
        created: false,
        message:
          this.toMessageView(existing),
      };
    }

    if (
      incident.status ===
      IncidentStatus.CLOSED
    ) {
      throw new ConflictException(
        'Closed incidents are read-only and cannot receive new messages.',
      );
    }

    const storageKey =
      `voice/${randomUUID()}.${media.fileExtension}`;

    try {
      await this.privateObjectStorage
        .upload({
          storageKey,
          contentType:
            media.mimeType,
          bytes: upload.bytes,
        });
    } catch (error) {
      this.throwStorageUnavailable(
        error,
      );
    }

    let result: {
      incident: Incident;
      message: IncidentMessage;
      created: boolean;
    };

    try {
      result =
        await this.dataSource.transaction(
          async (manager) =>
            this.createVoiceMessageTransaction(
              manager,
              incidentId,
              senderUserId,
              senderRole,
              input,
              media,
              storageKey,
            ),
        );
    } catch (error) {
      await this.removeVoiceObjectBestEffort(
        storageKey,
      );
      throw error;
    }

    if (!result.created) {
      await this.removeVoiceObjectBestEffort(
        storageKey,
      );
    } else {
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

  async createVoicePlayback(
    incidentId: string,
    messageId: string,
    userId: string,
    role: UserRole,
  ): Promise<IncidentVoicePlaybackView> {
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

    const message =
      await this.dataSource
        .getRepository(
          IncidentMessage,
        )
        .findOne({
          where: {
            id: messageId,
            incidentId,
          },
          relations: {
            attachment: true,
          },
        });

    if (
      !message ||
      message.type !==
        IncidentMessageType.VOICE ||
      !message.attachment ||
      message.attachment.incidentId !==
        incidentId ||
      message.attachment.mediaType !==
        IncidentAttachmentMediaType.VOICE ||
      message.attachment.deletedAt !==
        null
    ) {
      throw new NotFoundException(
        'Voice message was not found.',
      );
    }

    const expiresAt =
      new Date(
        Date.now() +
          VOICE_PLAYBACK_TTL_SECONDS *
            1000,
      ).toISOString();

    let url: string;

    try {
      url =
        await this.privateObjectStorage
          .createSignedReadUrl(
            message.attachment
              .storageKey,
            VOICE_PLAYBACK_TTL_SECONDS,
          );
    } catch (error) {
      this.throwStorageUnavailable(
        error,
      );
    }

    return {
      url: url!,
      expiresAt,
    };
  }

  private async createVoiceMessageTransaction(
    manager: EntityManager,
    incidentId: string,
    senderUserId: string,
    senderRole: UserRole,
    input: CreateIncidentVoiceMessageInput,
    media: ValidatedVoiceIncidentMedia,
    storageKey: string,
  ): Promise<{
    incident: Incident;
    message: IncidentMessage;
    created: boolean;
  }> {
    const incident =
      await manager
        .getRepository(Incident)
        .findOne({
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

    this.assertCanCreateVoice(
      senderRole,
    );

    const existing =
      await this.findExistingClientMessage(
        manager,
        incidentId,
        senderUserId,
        input.clientMessageId,
      );

    if (existing) {
      this.assertVoiceRetryMatches(
        existing,
        media.contentSha256,
      );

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

    const attachmentRepository =
      manager.getRepository(
        IncidentAttachment,
      );

    const attachment =
      attachmentRepository.create({
        incidentId,
        uploaderUserId:
          senderUserId,
        storageKey,
        mediaType:
          IncidentAttachmentMediaType.VOICE,
        mimeType: media.mimeType,
        sizeBytes:
          String(media.sizeBytes),
        durationMs:
          media.durationMs,
        contentSha256:
          media.contentSha256,
        deletedAt: null,
      });

    const savedAttachment =
      await attachmentRepository.save(
        attachment,
      );

    const messageRepository =
      manager.getRepository(
        IncidentMessage,
      );

    const message =
      messageRepository.create({
        incidentId,
        senderUserId,
        clientMessageId:
          input.clientMessageId,
        type:
          IncidentMessageType.VOICE,
        textContent: null,
        attachmentId:
          savedAttachment.id,
      });

    const savedMessage =
      await messageRepository.save(
        message,
      );

    const loaded =
      await messageRepository.findOne({
        where: {
          id: savedMessage.id,
        },
        relations: {
          senderUser: true,
          attachment: true,
        },
      });

    if (!loaded) {
      throw new Error(
        'Persisted incident voice message could not be reloaded.',
      );
    }

    return {
      incident: incident!,
      message: loaded,
      created: true,
    };
  }

  private async findExistingClientMessage(
    manager: EntityManager,
    incidentId: string,
    senderUserId: string,
    clientMessageId: string,
  ): Promise<IncidentMessage | null> {
    return manager
      .getRepository(
        IncidentMessage,
      )
      .findOne({
        where: {
          incidentId,
          senderUserId,
          clientMessageId,
        },
        relations: {
          senderUser: true,
          attachment: true,
        },
      });
  }

  private assertVoiceRetryMatches(
    existing: IncidentMessage,
    contentSha256: string,
  ): void {
    if (
      existing.type !==
        IncidentMessageType.VOICE ||
      !existing.attachment ||
      existing.attachment
        .contentSha256 !==
        contentSha256
    ) {
      throw new ConflictException(
        'clientMessageId was already used with different message content.',
      );
    }
  }

  private async validateVoiceMedia(
    upload: IncidentVoiceUploadInput,
  ): Promise<ValidatedVoiceIncidentMedia> {
    try {
      return await this.voiceMediaValidator
        .validate(
          upload.bytes,
          upload.declaredMimeType,
        );
    } catch (error) {
      if (
        error instanceof
        VoiceIncidentMediaValidationError
      ) {
        throw new BadRequestException(
          'Invalid incident voice recording.',
        );
      }

      throw error;
    }
  }

  private assertCanCreateVoice(
    role: UserRole,
  ): void {
    if (
      role === UserRole.TOURIST ||
      this.isSocRole(role)
    ) {
      return;
    }

    throw new ForbiddenException(
      'This role cannot create incident voice messages.',
    );
  }

  private throwStorageUnavailable(
    error: unknown,
  ): never {
    if (
      error instanceof
      PrivateObjectStorageError
    ) {
      throw new ServiceUnavailableException(
        'Incident voice storage is unavailable.',
      );
    }

    throw error;
  }

  private async removeVoiceObjectBestEffort(
    storageKey: string,
  ): Promise<void> {
    try {
      await this.privateObjectStorage
        .remove(storageKey);
    } catch {
      this.logger.warn(
        'Best-effort cleanup failed for incident voice object.',
      );
    }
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
