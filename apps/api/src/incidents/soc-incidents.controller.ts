import {
  Controller,
  Get,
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
import { IncidentsService } from './incidents.service';
import type {
  IncidentAcknowledgementResultView,
  SocIncidentView,
} from './incident.types';

@Controller('api/v1/soc/incidents')
@UseGuards(
  ProviderAuthGuard,
  ApplicationUserGuard,
  ApplicationRoleGuard,
)
@RequireRoles(
  UserRole.SOC_OPERATOR,
  UserRole.SOC_SUPERVISOR,
)
export class SocIncidentsController {
  constructor(
    private readonly incidentsService:
      IncidentsService,
  ) {}

  @Get()
  async listIncidents():
    Promise<SocIncidentView[]> {
    return this.incidentsService
      .listSocIncidents();
  }

  @Post(':incidentId/acknowledge')
  async acknowledgeIncident(
    @Req()
    request: ApplicationUserRequest,
    @Param(
      'incidentId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    incidentId: string,
  ): Promise<IncidentAcknowledgementResultView> {
    if (!request.appUser) {
      throw new InternalServerErrorException(
        'Authenticated application user was not attached to the request.',
      );
    }

    return this.incidentsService
      .acknowledgeIncident(
        incidentId,
        request.appUser.id,
      );
  }
}
