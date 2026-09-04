const DEFAULT_LOCAL_API_BASE_URL = 'http://localhost:3001';

export interface SupabasePublicConfiguration {
  url: string;
  publishableKey: string;
}

export interface PublicWebEnvironment {
  apiBaseUrl: string;
  supabase: SupabasePublicConfiguration | null;
}

function normalizeOptional(value: string | undefined): string | undefined {
  const normalized = value?.trim();

  return normalized ? normalized : undefined;
}

function parseHttpUrl(value: string, variableName: string): string {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error(`${variableName} must be a valid absolute URL.`);
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`${variableName} must use http or https.`);
  }

  return url.toString().replace(/\/$/, '');
}

export function getPublicWebEnvironment(): PublicWebEnvironment {
  const apiBaseUrl =
    normalizeOptional(process.env.NEXT_PUBLIC_API_BASE_URL) ??
    DEFAULT_LOCAL_API_BASE_URL;

  const supabaseUrl = normalizeOptional(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
  );

  const supabasePublishableKey = normalizeOptional(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );

  if (Boolean(supabaseUrl) !== Boolean(supabasePublishableKey)) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be configured together.',
    );
  }

  return {
    apiBaseUrl: parseHttpUrl(
      apiBaseUrl,
      'NEXT_PUBLIC_API_BASE_URL',
    ),
    supabase:
      supabaseUrl && supabasePublishableKey
        ? {
            url: parseHttpUrl(
              supabaseUrl,
              'NEXT_PUBLIC_SUPABASE_URL',
            ),
            publishableKey: supabasePublishableKey,
          }
        : null,
  };
}
