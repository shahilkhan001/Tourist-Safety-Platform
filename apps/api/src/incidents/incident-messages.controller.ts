import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  InternalServerErrorException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { z } from 'zod';
import {
  UserRole,
} from '../accounts/account.enums';
import {
  ApplicationRoleGuard,
} from '../accounts/application-role.guard';
import type {
  ApplicationUserRequest,
} from '../accounts/application-user-request';
import {
  ApplicationUserGuard,
} from '../accounts/application-user.guard';
import {
  RequireRoles,
} from '../accounts/require-roles.decorator';
import {
  ProviderAuthGuard,
} from '../auth/provider-auth.guard';
import {
  createIncidentTextMessageBodySchema,
  createIncidentVoiceMessageBodySchema,
  listIncidentMessagesQuerySchema,
} from './incident-input.schemas';
import {
  IncidentMessagesService,
} from './incident-messages.service';
import {
  MAX_VOICE_INCIDENT_MEDIA_BYTES,
} from './voice-incident-media.validator';
import type {
  CreateIncidentMessageResultView,
  IncidentMessageHistoryView,
  IncidentVoicePlaybackView,
} from './incident.types';

interface UploadedIncidentVoiceFile {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

@Controller(
  'api/v1/incidents/:incidentId/messages',
)
@UseGuards(
  ProviderAuthGuard,
  ApplicationUserGuard,
  ApplicationRoleGuard,
)
@RequireRoles(
  UserRole.TOURIST,
  UserRole.SOC_OPERATOR,
  UserRole.SOC_SUPERVISOR,
)
export class IncidentMessagesController {
  constructor(
    private readonly incidentMessagesService:
      IncidentMessagesService,
  ) {}

  @Get()
  async listMessages(
    @Req()
    request: ApplicationUserRequest,
    @Param(
      'incidentId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    incidentId: string,
    @Query()
    query: unknown,
  ): Promise<IncidentMessageHistoryView> {
    const user =
      this.requireApplicationUser(
        request,
      );

    const input =
      this.parseInput(
        listIncidentMessagesQuerySchema,
        query,
      );

    return this.incidentMessagesService
      .listMessages(
        incidentId,
        user.id,
        user.role,
        input,
      );
  }

  @Post()
  async createTextMessage(
    @Req()
    request: ApplicationUserRequest,
    @Param(
      'incidentId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    incidentId: string,
    @Body()
    body: unknown,
  ): Promise<CreateIncidentMessageResultView> {
    const user =
      this.requireApplicationUser(
        request,
      );

    const input =
      this.parseInput(
        createIncidentTextMessageBodySchema,
        body,
      );

    return this.incidentMessagesService
      .createTextMessage(
        incidentId,
        user.id,
        user.role,
        input,
      );
  }

  @Post('voice')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize:
          MAX_VOICE_INCIDENT_MEDIA_BYTES,
        files: 1,
        fields: 1,
        parts: 3,
        fieldSize: 128,
      },
    }),
  )
  async createVoiceMessage(
    @Req()
    request: ApplicationUserRequest,
    @Param(
      'incidentId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    incidentId: string,
    @Body()
    body: unknown,
    @UploadedFile()
    file:
      | UploadedIncidentVoiceFile
      | undefined,
  ): Promise<CreateIncidentMessageResultView> {
    const user =
      this.requireApplicationUser(
        request,
      );

    const input =
      this.parseInput(
        createIncidentVoiceMessageBodySchema,
        body,
      );

    if (!file) {
      throw new BadRequestException(
        'A voice recording file is required.',
      );
    }

    return this.incidentMessagesService
      .createVoiceMessage(
        incidentId,
        user.id,
        user.role,
        input,
        {
          bytes: file.buffer,
          declaredMimeType:
            file.mimetype,
        },
      );
  }

  @Post(':messageId/voice-playback')
  @Header('Cache-Control', 'no-store')
  async createVoicePlayback(
    @Req()
    request: ApplicationUserRequest,
    @Param(
      'incidentId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    incidentId: string,
    @Param(
      'messageId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    messageId: string,
  ): Promise<IncidentVoicePlaybackView> {
    const user =
      this.requireApplicationUser(
        request,
      );

    return this.incidentMessagesService
      .createVoicePlayback(
        incidentId,
        messageId,
        user.id,
        user.role,
      );
  }

  private requireApplicationUser(
    request: ApplicationUserRequest,
  ) {
    if (!request.appUser) {
      throw new InternalServerErrorException(
        'Authenticated application user was not attached to the request.',
      );
    }

    return request.appUser;
  }

  private parseInput<T>(
    schema: z.ZodType<T>,
    value: unknown,
  ): T {
    const result =
      schema.safeParse(value);

    if (!result.success) {
      throw new BadRequestException(
        'Invalid request input.',
      );
    }

    return result.data;
  }
}
