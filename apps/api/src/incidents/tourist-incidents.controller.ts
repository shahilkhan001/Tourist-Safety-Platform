import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '../accounts/account.enums';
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
import { z } from 'zod';
import {
  submitIncidentFeedbackBodySchema,
} from './incident-input.schemas';
import { IncidentsService } from './incidents.service';
import type {
  DismissIncidentFeedbackResultView,
  IncidentView,
  SubmitIncidentFeedbackResultView,
} from './incident.types';

@Controller('api/v1/incidents')
export class TouristIncidentsController {
  constructor(
    private readonly incidentsService:
      IncidentsService,
  ) {}

  @Get('me')
  @UseGuards(
    ProviderAuthGuard,
    ApplicationUserGuard,
    ApplicationRoleGuard,
  )
  @RequireRoles(UserRole.TOURIST)
  async listOwnIncidents(
    @Req()
    request: ApplicationUserRequest,
  ): Promise<IncidentView[]> {
    if (!request.appUser) {
      throw new InternalServerErrorException(
        'Authenticated application user was not attached to the request.',
      );
    }

    return this.incidentsService
      .listTouristIncidents(
        request.appUser.id,
      );
  }

  @Post(':incidentId/feedback')
  @HttpCode(HttpStatus.OK)
  @UseGuards(
    ProviderAuthGuard,
    ApplicationUserGuard,
    ApplicationRoleGuard,
  )
  @RequireRoles(UserRole.TOURIST)
  async submitFeedback(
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
  ): Promise<SubmitIncidentFeedbackResultView> {
    if (!request.appUser) {
      throw new InternalServerErrorException(
        'Authenticated application user was not attached to the request.',
      );
    }

    const input =
      this.parseBody(
        submitIncidentFeedbackBodySchema,
        body,
      );

    return this.incidentsService
      .submitIncidentFeedback(
        incidentId,
        request.appUser.id,
        input,
      );
  }

  @Post(':incidentId/feedback/dismiss')
  @HttpCode(HttpStatus.OK)
  @UseGuards(
    ProviderAuthGuard,
    ApplicationUserGuard,
    ApplicationRoleGuard,
  )
  @RequireRoles(UserRole.TOURIST)
  async dismissFeedback(
    @Req()
    request: ApplicationUserRequest,
    @Param(
      'incidentId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    incidentId: string,
  ): Promise<DismissIncidentFeedbackResultView> {
    if (!request.appUser) {
      throw new InternalServerErrorException(
        'Authenticated application user was not attached to the request.',
      );
    }

    return this.incidentsService
      .dismissIncidentFeedback(
        incidentId,
        request.appUser.id,
      );
  }

  private parseBody<T>(
    schema: z.ZodType<T>,
    body: unknown,
  ): T {
    const result =
      schema.safeParse(body);

    if (!result.success) {
      throw new BadRequestException(
        'Invalid request body.',
      );
    }

    return result.data;
  }
}
