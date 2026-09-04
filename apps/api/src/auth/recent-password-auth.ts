import type { VerifiedAuthIdentity } from './auth-provider';

export const RECENT_PASSWORD_AUTH_MAX_AGE_SECONDS =
  5 * 60;

export const AUTH_TIMESTAMP_FUTURE_SKEW_SECONDS =
  60;

export function hasRecentPasswordAuthentication(
  identity: VerifiedAuthIdentity,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  return identity.authenticationMethods.some(
    ({ method, timestamp }) => {
      if (
        method !== 'password' ||
        timestamp === null ||
        !Number.isInteger(timestamp) ||
        timestamp <= 0
      ) {
        return false;
      }

      const ageSeconds =
        nowSeconds - timestamp;

      return (
        ageSeconds >=
          -AUTH_TIMESTAMP_FUTURE_SKEW_SECONDS &&
        ageSeconds <=
          RECENT_PASSWORD_AUTH_MAX_AGE_SECONDS
      );
    },
  );
}
