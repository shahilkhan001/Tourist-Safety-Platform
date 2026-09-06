import {
  getBrowserSupabaseClient,
} from '@/lib/supabase/browser';

export async function getBrowserAccessToken(
  accessTokenForTesting?: string,
): Promise<string> {
  /*
   * Development-only test-token support follows the same rule as
   * the Stage 6 location harness. Production builds always ignore
   * the override and use the authenticated Supabase session.
   */
  if (
    process.env.NODE_ENV !== 'production' &&
    accessTokenForTesting
  ) {
    return accessTokenForTesting;
  }

  const client =
    getBrowserSupabaseClient();

  if (!client) {
    throw new Error(
      'Authentication is not configured for this environment.',
    );
  }

  const {
    data,
    error,
  } = await client.auth.getSession();

  const accessToken =
    data.session?.access_token ?? null;

  if (error || !accessToken) {
    throw new Error(
      'Your authenticated session is no longer available.',
    );
  }

  return accessToken;
}
