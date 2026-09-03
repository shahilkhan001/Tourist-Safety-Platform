export function parsePostgresDatabaseUrl(value: string): URL {
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(value);
  } catch {
    throw new Error('DATABASE_URL must be a valid URL.');
  }

  if (
    parsedUrl.protocol !== 'postgres:' &&
    parsedUrl.protocol !== 'postgresql:'
  ) {
    throw new Error(
      'DATABASE_URL must use the postgres or postgresql protocol.',
    );
  }

  if (!parsedUrl.hostname) {
    throw new Error('DATABASE_URL must include a database host.');
  }

  if (!parsedUrl.pathname || parsedUrl.pathname === '/') {
    throw new Error('DATABASE_URL must include a database name.');
  }

  return parsedUrl;
}

export function isPostgresDatabaseUrl(value: string): boolean {
  try {
    parsePostgresDatabaseUrl(value);
    return true;
  } catch {
    return false;
  }
}
