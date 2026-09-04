import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getPublicWebEnvironment } from '@/lib/config/public-env';

let browserClient: SupabaseClient | null | undefined;

export function getBrowserSupabaseClient(): SupabaseClient | null {
  if (browserClient !== undefined) {
    return browserClient;
  }

  const { supabase } = getPublicWebEnvironment();

  if (!supabase) {
    browserClient = null;
    return browserClient;
  }

  browserClient = createBrowserClient(
    supabase.url,
    supabase.publishableKey,
  );

  return browserClient;
}
