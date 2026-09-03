import { validateEnvironment } from './environment';

const validDatabaseUrl =
  'postgresql://tourist_safety_app:test-password@localhost:5433/tourist_safety';

describe('validateEnvironment', () => {
  it('uses safe defaults when optional values are not provided', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
      }),
    ).toEqual({
      NODE_ENV: 'development',
      PORT: 3001,
      DATABASE_URL: validDatabaseUrl,
    });
  });

  it('coerces a valid string port to a number', () => {
    expect(
      validateEnvironment({
        NODE_ENV: 'production',
        PORT: '8080',
        DATABASE_URL: validDatabaseUrl,
      }),
    ).toEqual({
      NODE_ENV: 'production',
      PORT: 8080,
      DATABASE_URL: validDatabaseUrl,
    });
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'development',
        PORT: '3001',
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('rejects a non-PostgreSQL DATABASE_URL', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'development',
        PORT: '3001',
        DATABASE_URL: 'https://example.com/database',
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('rejects an invalid NODE_ENV value', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'invalid',
        PORT: '3001',
        DATABASE_URL: validDatabaseUrl,
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('rejects a port outside the valid TCP range', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'development',
        PORT: '70000',
        DATABASE_URL: validDatabaseUrl,
      }),
    ).toThrow('Invalid environment configuration');
  });
});
