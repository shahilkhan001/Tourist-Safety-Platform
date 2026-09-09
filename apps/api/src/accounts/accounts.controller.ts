import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { z } from 'zod';
import { ProviderAuthGuard } from '../auth/provider-auth.guard';
import { UserRole } from './account.enums';
import {
  createEmergencyContactSchema,
  deleteAccountSchema,
  reorderEmergencyContactsSchema,
  updateEmergencyContactSchema,
  updateTouristProfileSchema,
} from './account-input.schemas';
import type { ApplicationUserRequest } from './application-user-request';
import { ApplicationRoleGuard } from './application-role.guard';
import { ApplicationUserGuard } from './application-user.guard';
import { AccountDeletionService } from './account-deletion.service';
import {
  AccountsService,
  type AccountView,
  type EmergencyContactView,
  type TouristProfileView,
} from './accounts.service';
import { RequireRoles } from './require-roles.decorator';

@Controller('api/v1')
export class AccountsController {
  constructor(
    private readonly accountsService: AccountsService,
    private readonly accountDeletionService: AccountDeletionService,
  ) {}

  @Post('auth/bootstrap')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ProviderAuthGuard)
  async bootstrap(
    @Req() request: ApplicationUserRequest,
  ): Promise<AccountView> {
    if (!request.authIdentity) {
      throw new InternalServerErrorException(
        'Authenticated identity was not attached to the request.',
      );
    }

    return this.accountsService.bootstrapTourist(request.authIdentity);
  }

  @Get('me')
  @UseGuards(ProviderAuthGuard, ApplicationUserGuard)
  async getMe(@Req() request: ApplicationUserRequest): Promise<AccountView> {
    if (!request.authIdentity || !request.appUser) {
      throw new InternalServerErrorException(
        'Authenticated application user was not attached to the request.',
      );
    }

    return this.accountsService.getAccountView(
      request.appUser,
      request.authIdentity.email,
    );
  }

  @Post('me/account-deletion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(ProviderAuthGuard)
  async deleteAccount(
    @Req() request: ApplicationUserRequest,
    @Body() body: unknown,
  ): Promise<void> {
    if (!request.authIdentity) {
      throw new InternalServerErrorException(
        'Authenticated identity was not attached to the request.',
      );
    }

    this.parseBody(deleteAccountSchema, body);

    await this.accountDeletionService.deleteTouristAccount(
      request.authIdentity,
    );
  }

  @Patch('me/profile')
  @UseGuards(ProviderAuthGuard, ApplicationUserGuard, ApplicationRoleGuard)
  @RequireRoles(UserRole.TOURIST)
  async updateProfile(
    @Req() request: ApplicationUserRequest,
    @Body() body: unknown,
  ): Promise<TouristProfileView> {
    const user = this.requireApplicationUser(request);
    const input = this.parseBody(updateTouristProfileSchema, body);

    return this.accountsService.updateTouristProfile(user.id, input);
  }

  @Get('me/emergency-contacts')
  @UseGuards(ProviderAuthGuard, ApplicationUserGuard, ApplicationRoleGuard)
  @RequireRoles(UserRole.TOURIST)
  async listEmergencyContacts(
    @Req() request: ApplicationUserRequest,
  ): Promise<EmergencyContactView[]> {
    const user = this.requireApplicationUser(request);

    return this.accountsService.listEmergencyContacts(user.id);
  }

  @Post('me/emergency-contacts')
  @UseGuards(ProviderAuthGuard, ApplicationUserGuard, ApplicationRoleGuard)
  @RequireRoles(UserRole.TOURIST)
  async createEmergencyContact(
    @Req() request: ApplicationUserRequest,
    @Body() body: unknown,
  ): Promise<EmergencyContactView> {
    const user = this.requireApplicationUser(request);
    const input = this.parseBody(createEmergencyContactSchema, body);

    return this.accountsService.createEmergencyContact(user.id, input);
  }

  @Put('me/emergency-contacts/order')
  @UseGuards(
    ProviderAuthGuard,
    ApplicationUserGuard,
    ApplicationRoleGuard,
  )
  @RequireRoles(UserRole.TOURIST)
  async reorderEmergencyContacts(
    @Req() request: ApplicationUserRequest,
    @Body() body: unknown,
  ): Promise<EmergencyContactView[]> {
    const user =
      this.requireApplicationUser(request);
    const input =
      this.parseBody(
        reorderEmergencyContactsSchema,
        body,
      );

    return this.accountsService.reorderEmergencyContacts(
      user.id,
      input,
    );
  }

  @Patch('me/emergency-contacts/:contactId')
  @UseGuards(ProviderAuthGuard, ApplicationUserGuard, ApplicationRoleGuard)
  @RequireRoles(UserRole.TOURIST)
  async updateEmergencyContact(
    @Req() request: ApplicationUserRequest,
    @Param('contactId', new ParseUUIDPipe({ version: '4' }))
    contactId: string,
    @Body() body: unknown,
  ): Promise<EmergencyContactView> {
    const user = this.requireApplicationUser(request);
    const input = this.parseBody(updateEmergencyContactSchema, body);

    return this.accountsService.updateEmergencyContact(
      user.id,
      contactId,
      input,
    );
  }

  @Delete('me/emergency-contacts/:contactId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(ProviderAuthGuard, ApplicationUserGuard, ApplicationRoleGuard)
  @RequireRoles(UserRole.TOURIST)
  async deleteEmergencyContact(
    @Req() request: ApplicationUserRequest,
    @Param('contactId', new ParseUUIDPipe({ version: '4' }))
    contactId: string,
  ): Promise<void> {
    const user = this.requireApplicationUser(request);

    await this.accountsService.deleteEmergencyContact(user.id, contactId);
  }

  private requireApplicationUser(request: ApplicationUserRequest) {
    if (!request.appUser) {
      throw new InternalServerErrorException(
        'Authenticated application user was not attached to the request.',
      );
    }

    return request.appUser;
  }

  private parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
    const result = schema.safeParse(body);

    if (!result.success) {
      throw new BadRequestException('Invalid request body.');
    }

    return result.data;
  }
}
