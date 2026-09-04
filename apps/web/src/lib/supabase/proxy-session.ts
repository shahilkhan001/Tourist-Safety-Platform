import { createServerClient } from '@supabase/ssr';
import {
  NextResponse,
  type NextRequest,
} from 'next/server';
import { getPublicWebEnvironment } from '@/lib/config/public-env';

export async function refreshSupabaseSession(
  request: NextRequest,
): Promise<NextResponse> {
  const { supabase } = getPublicWebEnvironment();

  if (!supabase) {
    return NextResponse.next({
      request,
    });
  }

  let response = NextResponse.next({
    request,
  });

  const client = createServerClient(
    supabase.url,
    supabase.publishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }

          response = NextResponse.next({
            request,
          });

          for (const {
            name,
            value,
            options,
          } of cookiesToSet) {
            response.cookies.set(
              name,
              value,
              options,
            );
          }
        },
      },
    },
  );

  /*
   * Refresh/validate the provider authentication state when
   * auth-sensitive routes are requested. Application roles and
   * authorization remain authoritative in the NestJS backend.
   */
  await client.auth.getClaims();

  return response;
}
