import { validateEnvironment } from './environment';

const validDatabaseUrl =
  'postgresql://tourist_safety_app:test-password@localhost:5433/tourist_safety';

const defaultWebOrigin = 'http://localhost:3000';

const defaultGeofenceEventRetentionDays = 30;

const validSupabaseConfig = {
  SUPABASE_URL: 'https://example-project.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
};

describe('validateEnvironment', () => {
  it('uses safe defaults when optional values are not provided', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
      }),
    ).toEqual({
      NODE_ENV: 'development',
      PORT: 3001,
      WEB_ORIGIN: defaultWebOrigin,
      DATABASE_URL: validDatabaseUrl,
      GEOFENCE_EVENT_RETENTION_DAYS:
        defaultGeofenceEventRetentionDays,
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
      WEB_ORIGIN: defaultWebOrigin,
      DATABASE_URL: validDatabaseUrl,
      GEOFENCE_EVENT_RETENTION_DAYS:
        defaultGeofenceEventRetentionDays,
    });
  });

  it('accepts an explicit WEB_ORIGIN', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        WEB_ORIGIN: 'https://tourist-safety.example',
      }),
    ).toEqual({
      NODE_ENV: 'development',
      PORT: 3001,
      WEB_ORIGIN: 'https://tourist-safety.example',
      DATABASE_URL: validDatabaseUrl,
      GEOFENCE_EVENT_RETENTION_DAYS:
        defaultGeofenceEventRetentionDays,
    });
  });

  it('normalizes WEB_ORIGIN to an origin', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        WEB_ORIGIN:
          'https://tourist-safety.example/some/path?query=value',
      }).WEB_ORIGIN,
    ).toBe('https://tourist-safety.example');
  });

  it('rejects an invalid WEB_ORIGIN', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        WEB_ORIGIN: 'not-a-valid-url',
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('accepts Supabase verification configuration', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        ...validSupabaseConfig,
      }),
    ).toEqual({
      NODE_ENV: 'development',
      PORT: 3001,
      WEB_ORIGIN: defaultWebOrigin,
      DATABASE_URL: validDatabaseUrl,
      GEOFENCE_EVENT_RETENTION_DAYS:
        defaultGeofenceEventRetentionDays,
      ...validSupabaseConfig,
    });
  });

  it('accepts an optional server-only Supabase secret key', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        ...validSupabaseConfig,
        SUPABASE_SECRET_KEY: 'test-server-only-secret-key',
      }),
    ).toEqual({
      NODE_ENV: 'development',
      PORT: 3001,
      WEB_ORIGIN: defaultWebOrigin,
      DATABASE_URL: validDatabaseUrl,
      GEOFENCE_EVENT_RETENTION_DAYS:
        defaultGeofenceEventRetentionDays,
      ...validSupabaseConfig,
      SUPABASE_SECRET_KEY: 'test-server-only-secret-key',
    });
  });

  it('accepts private incident-media storage configuration', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        ...validSupabaseConfig,
        SUPABASE_SECRET_KEY: 'test-server-only-secret-key',
        INCIDENT_MEDIA_STORAGE_BUCKET: 'incident-voice',
      }).INCIDENT_MEDIA_STORAGE_BUCKET,
    ).toBe('incident-voice');
  });

  it('rejects an incident-media storage bucket without server-side Supabase access', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        ...validSupabaseConfig,
        INCIDENT_MEDIA_STORAGE_BUCKET: 'incident-voice',
      }),
    ).toThrow(
      'INCIDENT_MEDIA_STORAGE_BUCKET requires complete server-side Supabase configuration.',
    );
  });

  it('rejects a blank incident-media storage bucket name', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        ...validSupabaseConfig,
        SUPABASE_SECRET_KEY: 'test-server-only-secret-key',
        INCIDENT_MEDIA_STORAGE_BUCKET: '   ',
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('accepts an explicit geofence-event retention period', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        GEOFENCE_EVENT_RETENTION_DAYS: '45',
      }).GEOFENCE_EVENT_RETENTION_DAYS,
    ).toBe(45);
  });

  it('rejects an invalid geofence-event retention period', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        GEOFENCE_EVENT_RETENTION_DAYS: '0',
      }),
    ).toThrow(
      'Invalid environment configuration',
    );

    expect(() =>
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        GEOFENCE_EVENT_RETENTION_DAYS: '366',
      }),
    ).toThrow(
      'Invalid environment configuration',
    );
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

  it('rejects a Supabase URL without a publishable key', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        SUPABASE_URL: validSupabaseConfig.SUPABASE_URL,
      }),
    ).toThrow(
      'SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured together.',
    );
  });

  it('rejects a publishable key without a Supabase URL', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        SUPABASE_PUBLISHABLE_KEY:
          validSupabaseConfig.SUPABASE_PUBLISHABLE_KEY,
      }),
    ).toThrow(
      'SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured together.',
    );
  });

  it('rejects a Supabase secret without verification configuration', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        SUPABASE_SECRET_KEY: 'test-server-only-secret-key',
      }),
    ).toThrow(
      'SUPABASE_SECRET_KEY requires SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.',
    );
  });

  it('rejects an invalid Supabase URL', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: validDatabaseUrl,
        SUPABASE_URL: 'not-a-url',
        SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
      }),
    ).toThrow('Invalid environment configuration');
  });
});
