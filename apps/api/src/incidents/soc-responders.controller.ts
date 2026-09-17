import {
  BadRequestException,
  Body,
  Controller,
  Get,
  InternalServerErrorException,
  Param,
  ParseUUIDPipe,
  Patch,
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
  updateResponderAvailabilityBodySchema,
} from './incident-input.schemas';
import { IncidentsService } from './incidents.service';
import type {
  SocResponderAvailabilityResultView,
  SocResponderOptionView,
} from './incident.types';

@Controller('api/v1/soc/responders')
@UseGuards(
  ProviderAuthGuard,
  ApplicationUserGuard,
  ApplicationRoleGuard,
)
@RequireRoles(
  UserRole.SOC_OPERATOR,
  UserRole.SOC_SUPERVISOR,
)
export class SocRespondersController {
  constructor(
    private readonly incidentsService:
      IncidentsService,
  ) {}

  @Get()
  async listResponders():
    Promise<SocResponderOptionView[]> {
    return this.incidentsService
      .listSocResponders();
  }

  @Patch(':responderUserId/availability')
  async updateAvailability(
    @Req()
    request: ApplicationUserRequest,
    @Param(
      'responderUserId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    responderUserId: string,
    @Body()
    body: unknown,
  ): Promise<SocResponderAvailabilityResultView> {
    const user =
      this.requireApplicationUser(request);

    const input =
      this.parseBody(
        updateResponderAvailabilityBodySchema,
        body,
      );

    return this.incidentsService
      .updateResponderAvailability(
        responderUserId,
        user.id,
        input.availability,
        input.note,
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
