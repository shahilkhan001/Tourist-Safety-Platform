import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { z } from 'zod';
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
import {
  createSosBodySchema,
} from './incident-input.schemas';
import { IncidentsService } from './incidents.service';
import type {
  SosSubmissionView,
} from './incident.types';

@Controller('api/v1/sos')
export class SosController {
  constructor(
    private readonly incidentsService:
      IncidentsService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @UseGuards(
    ProviderAuthGuard,
    ApplicationUserGuard,
    ApplicationRoleGuard,
  )
  @RequireRoles(UserRole.TOURIST)
  async createSos(
    @Req()
    request: ApplicationUserRequest,
    @Body()
    body: unknown,
  ): Promise<SosSubmissionView> {
    if (!request.appUser) {
      throw new InternalServerErrorException(
        'Authenticated application user was not attached to the request.',
      );
    }

    const input =
      this.parseBody(
        createSosBodySchema,
        body,
      );

    return this.incidentsService
      .createSos(
        request.appUser.id,
        input,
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
