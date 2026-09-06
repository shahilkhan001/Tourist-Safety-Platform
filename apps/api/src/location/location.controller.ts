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
import {
  ApplicationRoleGuard,
} from '../accounts/application-role.guard';
import type {
  ApplicationUserRequest,
} from '../accounts/application-user-request';
import {
  ApplicationUserGuard,
} from '../accounts/application-user.guard';
import { UserRole } from '../accounts/account.enums';
import {
  RequireRoles,
} from '../accounts/require-roles.decorator';
import {
  ProviderAuthGuard,
} from '../auth/provider-auth.guard';
import {
  submitCurrentLocationBodySchema,
} from './location-input.schemas';
import { LocationService } from './location.service';
import type {
  TouristLocationUpdateView,
} from './location.types';

@Controller('api/v1/location')
export class LocationController {
  constructor(
    private readonly locationService: LocationService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @UseGuards(
    ProviderAuthGuard,
    ApplicationUserGuard,
    ApplicationRoleGuard,
  )
  @RequireRoles(UserRole.TOURIST)
  async submitCurrentLocation(
    @Req() request: ApplicationUserRequest,
    @Body() body: unknown,
  ): Promise<TouristLocationUpdateView> {
    if (!request.appUser) {
      throw new InternalServerErrorException(
        'Authenticated application user was not attached to the request.',
      );
    }

    const input = this.parseBody(
      submitCurrentLocationBodySchema,
      body,
    );

    return this.locationService.submitCurrentLocation(
      request.appUser.id,
      input,
    );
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
