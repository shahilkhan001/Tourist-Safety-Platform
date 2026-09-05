import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { z } from 'zod';
import {
  ApplicationRoleGuard,
} from '../accounts/application-role.guard';
import {
  ApplicationUserGuard,
} from '../accounts/application-user.guard';
import { UserRole } from '../accounts/account.enums';
import { RequireRoles } from '../accounts/require-roles.decorator';
import { ProviderAuthGuard } from '../auth/provider-auth.guard';
import { evaluatePointBodySchema } from './geography-input.schemas';
import { GeographyService } from './geography.service';
import type { PointGeographyEvaluation } from './geography.types';

@Controller('api/v1/geography')
export class GeographyController {
  constructor(
    private readonly geographyService: GeographyService,
  ) {}

  @Post('evaluate')
  @HttpCode(HttpStatus.OK)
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
  async evaluatePoint(
    @Body() body: unknown,
  ): Promise<PointGeographyEvaluation> {
    const input = this.parseBody(
      evaluatePointBodySchema,
      body,
    );

    return this.geographyService.evaluatePoint(input);
  }

  private parseBody<T>(
    schema: z.ZodType<T>,
    body: unknown,
  ): T {
    const result = schema.safeParse(body);

    if (!result.success) {
      throw new BadRequestException(
        'Invalid request body.',
      );
    }

    return result.data;
  }
}
