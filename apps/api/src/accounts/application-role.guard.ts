import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from './account.enums';
import type { ApplicationUserRequest } from './application-user-request';
import { REQUIRED_APPLICATION_ROLES } from './require-roles.decorator';

@Injectable()
export class ApplicationRoleGuard
  implements CanActivate
{
  constructor(
    private readonly reflector: Reflector,
  ) {}

  canActivate(
    context: ExecutionContext,
  ): boolean {
    const requiredRoles =
      this.reflector.getAllAndOverride<UserRole[]>(
        REQUIRED_APPLICATION_ROLES,
        [
          context.getHandler(),
          context.getClass(),
        ],
      );

    if (
      !requiredRoles ||
      requiredRoles.length === 0
    ) {
      return true;
    }

    const request =
      context
        .switchToHttp()
        .getRequest<ApplicationUserRequest>();

    if (!request.appUser) {
      throw new UnauthorizedException(
        'Authenticated application user is required.',
      );
    }

    if (
      !requiredRoles.includes(
        request.appUser.role,
      )
    ) {
      throw new ForbiddenException(
        'This application role is not authorized for the requested operation.',
      );
    }

    return true;
  }
}
