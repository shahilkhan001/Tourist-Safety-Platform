import {
  BadRequestException,
  Body,
  Controller,
  Get,
  InternalServerErrorException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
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
  listIncidentMessagesQuerySchema,
} from './incident-input.schemas';
import {
  IncidentMessagesService,
} from './incident-messages.service';
import type {
  CreateIncidentMessageResultView,
  IncidentMessageHistoryView,
} from './incident.types';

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
