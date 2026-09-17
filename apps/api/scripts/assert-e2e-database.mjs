import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from 'node:process';

const scriptDirectory =
  dirname(fileURLToPath(import.meta.url));

const apiDirectory =
  join(scriptDirectory, '..');

if (!process.env.DATABASE_URL) {
  try {
    loadEnvFile(
      join(apiDirectory, '.env'),
    );
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

const databaseUrl =
  process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL is required for API E2E tests.',
  );
}

let parsedUrl;

try {
  parsedUrl = new URL(databaseUrl);
} catch {
  throw new Error(
    'DATABASE_URL must be a valid URL.',
  );
}

const allowedHosts = new Set([
  'localhost',
  '127.0.0.1',
  '[::1]',
  '::1',
]);

if (!allowedHosts.has(parsedUrl.hostname)) {
  throw new Error(
    'Refusing to run destructive API E2E tests against a non-local database.',
  );
}

const databaseName =
  decodeURIComponent(
    parsedUrl.pathname.replace(/^\/+/, ''),
  );

if (
  process.env.NODE_ENV !== 'test'
) {
  throw new Error(
    'Refusing to run API E2E tests unless NODE_ENV=test.',
  );
}

if (
  !databaseName.endsWith('_test')
) {
  throw new Error(
    `Refusing to run API E2E tests against "${databaseName}". ` +
      'The database name must end with "_test".',
  );
}

console.log(
  `E2E database guard passed: ${databaseName}`,
);
