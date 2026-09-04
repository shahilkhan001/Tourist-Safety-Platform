import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { ProviderAuthenticatedRequest } from './authenticated-request';
import { hasRecentPasswordAuthentication } from './recent-password-auth';

@Injectable()
export class RecentPasswordAuthGuard
  implements CanActivate
{
  canActivate(
    context: ExecutionContext,
  ): boolean {
    const request =
      context
        .switchToHttp()
        .getRequest<ProviderAuthenticatedRequest>();

    if (!request.authIdentity) {
      throw new UnauthorizedException(
        'Authenticated identity is required.',
      );
    }

    if (
      !hasRecentPasswordAuthentication(
        request.authIdentity,
      )
    ) {
      throw new ForbiddenException(
        'Recent password authentication is required.',
      );
    }

    return true;
  }
}
