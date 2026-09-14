import {
  BadRequestException,
  Body,
  Controller,
  Get,
  InternalServerErrorException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { z } from 'zod';
import { UserRole } from '../accounts/account.enums';
import type {
  ApplicationUserRequest,
} from '../accounts/application-user-request';
import {
  ApplicationRoleGuard,
} from '../accounts/application-role.guard';
import {
  ApplicationUserGuard,
} from '../accounts/application-user.guard';
import { RequireRoles } from '../accounts/require-roles.decorator';
import { ProviderAuthGuard } from '../auth/provider-auth.guard';
import {
  IncidentPriorityService,
} from '../incidents/incident-priority.service';
import {
  createRiskZoneSchema,
  setRiskZoneActivationSchema,
  updateRiskZoneSchema,
} from './risk-zone-input.schemas';
import {
  RiskZoneManagementService,
  type RiskZoneManagementView,
} from './risk-zone-management.service';

@Controller('api/v1/soc/risk-zones')
@UseGuards(
  ProviderAuthGuard,
  ApplicationUserGuard,
  ApplicationRoleGuard,
)
export class RiskZoneManagementController {
  constructor(
    private readonly riskZoneManagementService:
      RiskZoneManagementService,
    private readonly incidentPriorityService:
      IncidentPriorityService,
  ) {}

  @Get()
  @RequireRoles(
    UserRole.SOC_OPERATOR,
    UserRole.SOC_SUPERVISOR,
  )
  async listRiskZones():
    Promise<RiskZoneManagementView[]> {
    return this.riskZoneManagementService
      .listRiskZones();
  }

  @Get(':riskZoneId')
  @RequireRoles(
    UserRole.SOC_OPERATOR,
    UserRole.SOC_SUPERVISOR,
  )
  async getRiskZone(
    @Param(
      'riskZoneId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    riskZoneId: string,
  ): Promise<RiskZoneManagementView> {
    return this.riskZoneManagementService
      .getRiskZone(riskZoneId);
  }

  @Post()
  @RequireRoles(UserRole.SOC_SUPERVISOR)
  async createRiskZone(
    @Req()
    request: ApplicationUserRequest,
    @Body() body: unknown,
  ): Promise<RiskZoneManagementView> {
    const user =
      this.requireApplicationUser(
        request,
      );

    const input =
      this.parseBody(
        createRiskZoneSchema,
        body,
      );

    const zone =
      await this.riskZoneManagementService
        .createRiskZone(
          user.id,
          input,
        );

    await this.incidentPriorityService
      .recalculateOpenIncidentsAfterRiskZoneChange();

    return zone;
  }

  @Patch(':riskZoneId')
  @RequireRoles(UserRole.SOC_SUPERVISOR)
  async updateRiskZone(
    @Req()
    request: ApplicationUserRequest,
    @Param(
      'riskZoneId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    riskZoneId: string,
    @Body() body: unknown,
  ): Promise<RiskZoneManagementView> {
    const user =
      this.requireApplicationUser(
        request,
      );

    const input =
      this.parseBody(
        updateRiskZoneSchema,
        body,
      );

    const zone =
      await this.riskZoneManagementService
        .updateRiskZone(
          user.id,
          riskZoneId,
          input,
        );

    await this.incidentPriorityService
      .recalculateOpenIncidentsAfterRiskZoneChange();

    return zone;
  }

  @Patch(':riskZoneId/activation')
  @RequireRoles(UserRole.SOC_SUPERVISOR)
  async setRiskZoneActivation(
    @Req()
    request: ApplicationUserRequest,
    @Param(
      'riskZoneId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    riskZoneId: string,
    @Body() body: unknown,
  ): Promise<RiskZoneManagementView> {
    const user =
      this.requireApplicationUser(
        request,
      );

    const input =
      this.parseBody(
        setRiskZoneActivationSchema,
        body,
      );

    const zone =
      await this.riskZoneManagementService
        .setRiskZoneActive(
          user.id,
          riskZoneId,
          input.isActive,
        );

    await this.incidentPriorityService
      .recalculateOpenIncidentsAfterRiskZoneChange();

    return zone;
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
