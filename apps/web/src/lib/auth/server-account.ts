import type { AccountView } from '@/lib/api/accounts';
import { apiRequest } from '@/lib/api/client';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface ServerApplicationAccount {
  account: AccountView;
  accessToken: string;
}

export async function readServerApplicationAccount(): Promise<
  ServerApplicationAccount | null
> {
  const client = await createServerSupabaseClient();

  if (!client) {
    throw new Error(
      'Authentication is not configured for this environment.',
    );
  }

  /*
   * Cookie-backed session data must not be trusted for identity
   * on its own. Validate the JWT first, then use the associated
   * access token only to call the authoritative NestJS API.
   */
  const {
    data: claimsData,
    error: claimsError,
  } = await client.auth.getClaims();

  if (
    claimsError ||
    !claimsData?.claims?.sub
  ) {
    return null;
  }

  const {
    data: sessionData,
    error: sessionError,
  } = await client.auth.getSession();

  const accessToken =
    sessionData.session?.access_token ?? null;

  if (
    sessionError ||
    !accessToken
  ) {
    return null;
  }

  const account = await apiRequest<AccountView>(
    '/api/v1/me',
    {
      accessToken,
    },
  );

  return {
    account,
    accessToken,
  };
}
