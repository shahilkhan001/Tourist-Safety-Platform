import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { getPublicWebEnvironment } from '@/lib/config/public-env';

export async function createServerSupabaseClient(): Promise<
  SupabaseClient | null
> {
  const { supabase } = getPublicWebEnvironment();

  if (!supabase) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient(
    supabase.url,
    supabase.publishableKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const {
              name,
              value,
              options,
            } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            /*
             * Server Components can read request cookies but
             * cannot always write response cookies. Stage 4's
             * Proxy is responsible for normal session refresh.
             */
          }
        },
      },
    },
  );
}
