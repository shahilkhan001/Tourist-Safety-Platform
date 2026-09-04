import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AuthProviderError,
  AuthProviderErrorCode,
  type AuthProvider,
} from './auth-provider';
import { AUTH_PROVIDER } from './auth.constants';
import type { ProviderAuthenticatedRequest } from './authenticated-request';

@Injectable()
export class ProviderAuthGuard implements CanActivate {
  constructor(
    @Inject(AUTH_PROVIDER)
    private readonly authProvider: AuthProvider | null,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.authProvider) {
      throw new ServiceUnavailableException(
        'Authentication is unavailable.',
      );
    }

    const request =
      context.switchToHttp().getRequest<ProviderAuthenticatedRequest>();

    const accessToken = this.extractBearerToken(
      request.headers.authorization,
    );

    if (!accessToken) {
      throw new UnauthorizedException(
        'A valid Bearer access token is required.',
      );
    }

    try {
      request.authIdentity =
        await this.authProvider.verifyAccessToken(accessToken);

      return true;
    } catch (error) {
      if (
        error instanceof AuthProviderError &&
        (
          error.code ===
            AuthProviderErrorCode.TOKEN_VERIFICATION_FAILED ||
          error.code ===
            AuthProviderErrorCode.INVALID_IDENTITY
        )
      ) {
        throw new UnauthorizedException(
          'The access token is invalid or expired.',
        );
      }

      throw new ServiceUnavailableException(
        'Authentication is unavailable.',
      );
    }
  }

  private extractBearerToken(
    authorization: string | undefined,
  ): string | null {
    if (!authorization) {
      return null;
    }

    const match = /^Bearer[ \t]+(\S+)$/i.exec(authorization);

    return match?.[1] ?? null;
  }
}
