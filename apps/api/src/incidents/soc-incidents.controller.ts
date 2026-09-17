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
  assignIncidentBodySchema,
  closeIncidentBodySchema,
  priorityOverrideBodySchema,
  reassignIncidentBodySchema,
  resolveIncidentBodySchema,
  startIncidentResponseBodySchema,
  triageIncidentBodySchema,
} from './incident-input.schemas';
import { IncidentsService } from './incidents.service';
import type {
  IncidentAcknowledgementResultView,
  IncidentPriorityOverrideResultView,
  IncidentTransitionResultView,
  SocIncidentDetailView,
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

  @Get(':incidentId')
  async getIncident(
    @Param(
      'incidentId',
      new ParseUUIDPipe({
        version: '4',
      }),
    )
    incidentId: string,
  ): Promise<SocIncidentDetailView> {
    return this.incidentsService
      .getSocIncident(
        incidentId,
      );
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
    const user =
      this.requireApplicationUser(request);

    return this.incidentsService
      .acknowledgeIncident(
        incidentId,
        user.id,
      );
  }

  @Patch(':incidentId/priority-override')
  async updatePriorityOverride(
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
  ): Promise<IncidentPriorityOverrideResultView> {
    const user =
      this.requireApplicationUser(request);

    const input =
      this.parseBody(
        priorityOverrideBodySchema,
        body,
      );

    return this.incidentsService
      .updatePriorityOverride(
        incidentId,
        user.id,
        input.priority,
        input.reason,
      );
  }

  @Post(':incidentId/triage')
  async triageIncident(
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
  ): Promise<IncidentTransitionResultView> {
    const user =
      this.requireApplicationUser(request);

    const input =
      this.parseBody(
        triageIncidentBodySchema,
        body,
      );

    return this.incidentsService
      .triageIncident(
        incidentId,
        user.id,
        input.note,
      );
  }

  @Post(':incidentId/assign')
  async assignIncident(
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
  ): Promise<IncidentTransitionResultView> {
    const user =
      this.requireApplicationUser(request);

    const input =
      this.parseBody(
        assignIncidentBodySchema,
        body,
      );

    return this.incidentsService
      .assignIncident(
        incidentId,
        user.id,
        input.responderUserId,
        input.note,
      );
  }

  @Post(':incidentId/reassign')
  async reassignIncident(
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
  ): Promise<IncidentTransitionResultView> {
    const user =
      this.requireApplicationUser(request);

    const input =
      this.parseBody(
        reassignIncidentBodySchema,
        body,
      );

    return this.incidentsService
      .reassignIncident(
        incidentId,
        user.id,
        input.expectedResponderUserId,
        input.responderUserId,
        input.note,
      );
  }

  @Post(':incidentId/start-response')
  async startIncidentResponse(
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
  ): Promise<IncidentTransitionResultView> {
    const user =
      this.requireApplicationUser(request);

    const input =
      this.parseBody(
        startIncidentResponseBodySchema,
        body,
      );

    return this.incidentsService
      .startIncidentResponse(
        incidentId,
        user.id,
        input.note,
      );
  }

  @Post(':incidentId/resolve')
  async resolveIncident(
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
  ): Promise<IncidentTransitionResultView> {
    const user =
      this.requireApplicationUser(request);

    const input =
      this.parseBody(
        resolveIncidentBodySchema,
        body,
      );

    return this.incidentsService
      .resolveIncident(
        incidentId,
        user.id,
        input.note,
      );
  }

  @Post(':incidentId/close')
  async closeIncident(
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
  ): Promise<IncidentTransitionResultView> {
    const user =
      this.requireApplicationUser(request);

    const input =
      this.parseBody(
        closeIncidentBodySchema,
        body,
      );

    return this.incidentsService
      .closeIncident(
        incidentId,
        user.id,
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
