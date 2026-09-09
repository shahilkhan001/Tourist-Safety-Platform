import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  AuthProviderError,
  AuthProviderErrorCode,
  type AuthProvider,
  type VerifiedAuthenticationMethod,
  type VerifiedAuthIdentity,
} from '../auth-provider';

export interface SupabaseAuthProviderConfig {
  url: string;
  publishableKey: string;
  secretKey?: string;
}

type SupabaseClientFactory = typeof createClient;

const serverAuthOptions = {
  autoRefreshToken: false,
  persistSession: false,
  detectSessionInUrl: false,
} as const;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class SupabaseAuthProvider implements AuthProvider {
  private readonly verifierClient: SupabaseClient;
  private readonly adminClient: SupabaseClient | null;

  constructor(
    config: SupabaseAuthProviderConfig,
    clientFactory: SupabaseClientFactory = createClient,
  ) {
    this.verifierClient = clientFactory(config.url, config.publishableKey, {
      auth: serverAuthOptions,
    });

    this.adminClient = config.secretKey
      ? clientFactory(config.url, config.secretKey, {
          auth: serverAuthOptions,
        })
      : null;
  }

  async verifyAccessToken(accessToken: string): Promise<VerifiedAuthIdentity> {
    const { data, error } =
      await this.verifierClient.auth.getClaims(accessToken);

    if (error || !data) {
      throw new AuthProviderError(
        AuthProviderErrorCode.TOKEN_VERIFICATION_FAILED,
        error ? { cause: error } : undefined,
      );
    }

    const authUserId = data.claims.sub;

    if (typeof authUserId !== 'string' || !uuidPattern.test(authUserId)) {
      throw new AuthProviderError(AuthProviderErrorCode.INVALID_IDENTITY);
    }

    const email =
      typeof data.claims.email === 'string' ? data.claims.email : null;

    const expiresAtEpochSeconds =
      typeof data.claims.exp === 'number' &&
      Number.isFinite(data.claims.exp) &&
      data.claims.exp > 0
        ? data.claims.exp
        : undefined;

    return {
      authUserId,
      email,
      authenticationMethods: this.normalizeAuthenticationMethods(
        data.claims.amr,
      ),
      ...(expiresAtEpochSeconds === undefined
        ? {}
        : { expiresAtEpochSeconds }),
    };
  }

  async deleteAuthUser(authUserId: string): Promise<void> {
    if (!this.adminClient) {
      throw new AuthProviderError(AuthProviderErrorCode.ADMIN_NOT_CONFIGURED);
    }

    const { error } = await this.adminClient.auth.admin.deleteUser(authUserId);

    /*
     * Account deletion is intentionally idempotent.
     * The provider user may already be absent when a previous
     * deletion succeeded but our process lost the response or
     * crashed before local finalization.
     */
    if (error?.code === 'user_not_found') {
      return;
    }

    if (error) {
      throw new AuthProviderError(
        AuthProviderErrorCode.ADMIN_OPERATION_FAILED,
        { cause: error },
      );
    }
  }

  private normalizeAuthenticationMethods(
    amr: unknown,
  ): VerifiedAuthenticationMethod[] {
    if (!Array.isArray(amr)) {
      return [];
    }

    const methods: VerifiedAuthenticationMethod[] = [];

    for (const entry of amr) {
      if (typeof entry === 'string') {
        if (entry.length > 0) {
          methods.push({
            method: entry,
            timestamp: null,
          });
        }

        continue;
      }

      if (!entry || typeof entry !== 'object') {
        continue;
      }

      const method = Reflect.get(entry, 'method');

      const timestamp = Reflect.get(entry, 'timestamp');

      if (typeof method !== 'string' || method.length === 0) {
        continue;
      }

      methods.push({
        method,
        timestamp:
          typeof timestamp === 'number' && Number.isFinite(timestamp)
            ? timestamp
            : null,
      });
    }

    return methods;
  }
}
