import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UserStatus } from './account.enums';
import type { ApplicationUserRequest } from './application-user-request';
import { AccountsService } from './accounts.service';

@Injectable()
export class ApplicationUserGuard implements CanActivate {
  constructor(
    private readonly accountsService: AccountsService,
  ) {}

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request =
      context.switchToHttp().getRequest<ApplicationUserRequest>();

    const identity = request.authIdentity;

    if (!identity) {
      throw new UnauthorizedException(
        'Authenticated identity is required.',
      );
    }

    const user =
      await this.accountsService.findApplicationUser(
        identity.authUserId,
      );

    if (!user) {
      throw new ForbiddenException(
        'Application account is not provisioned.',
      );
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException(
        'Application account is not active.',
      );
    }

    request.appUser = user;

    return true;
  }
}
