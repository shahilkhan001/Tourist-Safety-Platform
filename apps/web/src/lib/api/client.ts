import { getPublicWebEnvironment } from '@/lib/config/public-env';

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export interface ApiRequestOptions extends RequestInit {
  accessToken?: string | null;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  if (!path.startsWith('/')) {
    throw new Error('API path must begin with "/".');
  }

  const { apiBaseUrl } = getPublicWebEnvironment();

  const {
    accessToken,
    headers: suppliedHeaders,
    ...requestInit
  } = options;

  const headers = new Headers(suppliedHeaders);

  headers.set('Accept', 'application/json');

  if (accessToken) {
    headers.set(
      'Authorization',
      `Bearer ${accessToken}`,
    );
  }

  const response = await fetch(
    `${apiBaseUrl}${path}`,
    {
      ...requestInit,
      headers,
      cache: requestInit.cache ?? 'no-store',
    },
  );

  if (!response.ok) {
    let message = 'The API request failed.';

    try {
      const body = (await response.json()) as {
        message?: unknown;
      };

      if (
        typeof body.message === 'string' &&
        body.message.trim()
      ) {
        message = body.message;
      }
    } catch {
      // Keep the safe generic error message.
    }

    throw new ApiRequestError(
      response.status,
      message,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
