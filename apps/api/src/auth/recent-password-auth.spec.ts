import type { VerifiedAuthIdentity } from './auth-provider';
import {
  AUTH_TIMESTAMP_FUTURE_SKEW_SECONDS,
  hasRecentPasswordAuthentication,
  RECENT_PASSWORD_AUTH_MAX_AGE_SECONDS,
} from './recent-password-auth';

const nowSeconds = 2_000_000_000;

function identity(
  method: string,
  timestamp: number | null,
): VerifiedAuthIdentity {
  return {
    authUserId:
      '55555555-5555-4555-8555-555555555555',
    email: 'tourist@example.com',
    authenticationMethods: [
      {
        method,
        timestamp,
      },
    ],
  };
}

describe('hasRecentPasswordAuthentication', () => {
  it('accepts a recent password authentication', () => {
    expect(
      hasRecentPasswordAuthentication(
        identity(
          'password',
          nowSeconds - 60,
        ),
        nowSeconds,
      ),
    ).toBe(true);
  });

  it('accepts the exact maximum allowed age', () => {
    expect(
      hasRecentPasswordAuthentication(
        identity(
          'password',
          nowSeconds -
            RECENT_PASSWORD_AUTH_MAX_AGE_SECONDS,
        ),
        nowSeconds,
      ),
    ).toBe(true);
  });

  it('rejects a password authentication older than the limit', () => {
    expect(
      hasRecentPasswordAuthentication(
        identity(
          'password',
          nowSeconds -
            RECENT_PASSWORD_AUTH_MAX_AGE_SECONDS -
            1,
        ),
        nowSeconds,
      ),
    ).toBe(false);
  });

  it('rejects a password method without a timestamp', () => {
    expect(
      hasRecentPasswordAuthentication(
        identity('password', null),
        nowSeconds,
      ),
    ).toBe(false);
  });

  it('rejects another authentication method', () => {
    expect(
      hasRecentPasswordAuthentication(
        identity(
          'token_refresh',
          nowSeconds,
        ),
        nowSeconds,
      ),
    ).toBe(false);
  });

  it('allows only limited future clock skew', () => {
    expect(
      hasRecentPasswordAuthentication(
        identity(
          'password',
          nowSeconds +
            AUTH_TIMESTAMP_FUTURE_SKEW_SECONDS,
        ),
        nowSeconds,
      ),
    ).toBe(true);

    expect(
      hasRecentPasswordAuthentication(
        identity(
          'password',
          nowSeconds +
            AUTH_TIMESTAMP_FUTURE_SKEW_SECONDS +
            1,
        ),
        nowSeconds,
      ),
    ).toBe(false);
  });
});
