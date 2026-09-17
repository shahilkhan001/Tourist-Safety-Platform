import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from 'node:process';
import pg from 'pg';

const { Client } = pg;

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const apiDirectory = join(scriptDirectory, '..');
const envPath = join(apiDirectory, '.env');

if (!process.env.TEST_DATABASE_URL) {
  try {
    loadEnvFile(envPath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL is required to run API E2E tests.',
  );
}

let parsedTestUrl;

try {
  parsedTestUrl = new URL(testDatabaseUrl);
} catch {
  throw new Error('TEST_DATABASE_URL must be a valid URL.');
}

if (
  parsedTestUrl.protocol !== 'postgres:' &&
  parsedTestUrl.protocol !== 'postgresql:'
) {
  throw new Error(
    'TEST_DATABASE_URL must use the postgres or postgresql protocol.',
  );
}

const allowedDestructiveHosts = new Set([
  'localhost',
  '127.0.0.1',
  '[::1]',
  '::1',
]);

if (!allowedDestructiveHosts.has(parsedTestUrl.hostname)) {
  throw new Error(
    'Refusing to recreate a non-local E2E database. ' +
      'This destructive runner is limited to local PostgreSQL instances.',
  );
}

const testDatabaseName = decodeURIComponent(
  parsedTestUrl.pathname.replace(/^\/+/, ''),
);

if (!/^[A-Za-z0-9_]+$/.test(testDatabaseName)) {
  throw new Error(
    'TEST_DATABASE_URL database name contains unsupported characters.',
  );
}

if (!testDatabaseName.endsWith('_test')) {
  throw new Error(
    `Refusing to use database "${testDatabaseName}" for E2E tests. ` +
      'The test database name must end with "_test".',
  );
}

const adminUrl = new URL(testDatabaseUrl);
adminUrl.pathname = '/postgres';

function quoteIdentifier(identifier) {
  return `"${identifier.replaceAll('"', '""')}"`;
}

async function withAdminClient(callback) {
  const client = new Client({
    connectionString: adminUrl.toString(),
  });

  await client.connect();

  try {
    await callback(client);
  } finally {
    await client.end();
  }
}

async function recreateTestDatabase() {
  await withAdminClient(async (client) => {
    const databaseIdentifier = quoteIdentifier(testDatabaseName);

    await client.query(
      `DROP DATABASE IF EXISTS ${databaseIdentifier} WITH (FORCE)`,
    );
    await client.query(`CREATE DATABASE ${databaseIdentifier}`);
  });
}

async function dropTestDatabase() {
  await withAdminClient(async (client) => {
    const databaseIdentifier = quoteIdentifier(testDatabaseName);

    await client.query(
      `DROP DATABASE IF EXISTS ${databaseIdentifier} WITH (FORCE)`,
    );
  });
}

function runNpmScript(script, forwardedArgs = []) {
  const npmExecPath = process.env.npm_execpath;

  if (!npmExecPath) {
    throw new Error(
      'npm_execpath is unavailable; E2E tests must be started through npm.',
    );
  }

  const npmArgs = [
    npmExecPath,
    'run',
    script,
  ];

  if (forwardedArgs.length > 0) {
    npmArgs.push('--', ...forwardedArgs);
  }

  const result = spawnSync(
    process.execPath,
    npmArgs,
    {
      cwd: apiDirectory,
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        DATABASE_URL: testDatabaseUrl,
      },
    },
  );

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(
      `npm run ${script} failed with exit code ${result.status}`,
    );
  }
}

const forwardedJestArgs =
  process.argv.slice(2);

console.log(
  `Preparing disposable E2E database: ${testDatabaseName}`,
);

try {
  await recreateTestDatabase();

  console.log('Running migrations against E2E database...');
  runNpmScript('db:migration:run');

  console.log('Running API E2E tests...');
  runNpmScript(
    'test:e2e:jest',
    forwardedJestArgs,
  );
} finally {
  console.log('Dropping disposable E2E database...');
  await dropTestDatabase();
}

console.log('E2E database cleanup completed.');
