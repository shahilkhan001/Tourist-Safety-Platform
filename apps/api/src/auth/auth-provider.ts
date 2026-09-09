export interface VerifiedAuthenticationMethod {
  method: string;
  timestamp: number | null;
}

export interface VerifiedAuthIdentity {
  authUserId: string;
  email: string | null;
  authenticationMethods: VerifiedAuthenticationMethod[];
  expiresAtEpochSeconds?: number;
}

export interface AuthProvider {
  verifyAccessToken(
    accessToken: string,
  ): Promise<VerifiedAuthIdentity>;

  deleteAuthUser(authUserId: string): Promise<void>;
}

export enum AuthProviderErrorCode {
  TOKEN_VERIFICATION_FAILED = 'TOKEN_VERIFICATION_FAILED',
  INVALID_IDENTITY = 'INVALID_IDENTITY',
  ADMIN_NOT_CONFIGURED = 'ADMIN_NOT_CONFIGURED',
  ADMIN_OPERATION_FAILED = 'ADMIN_OPERATION_FAILED',
}

export class AuthProviderError extends Error {
  constructor(
    public readonly code: AuthProviderErrorCode,
    options?: ErrorOptions,
  ) {
    super(`Authentication provider error: ${code}`, options);
    this.name = 'AuthProviderError';
  }
}
