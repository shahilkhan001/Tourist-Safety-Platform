import {
  Controller,
  Get,
  InternalServerErrorException,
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
import { IncidentsService } from './incidents.service';
import type {
  IncidentView,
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
}
