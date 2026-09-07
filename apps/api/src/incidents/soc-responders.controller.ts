import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '../accounts/account.enums';
import {
  ApplicationRoleGuard,
} from '../accounts/application-role.guard';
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
}
