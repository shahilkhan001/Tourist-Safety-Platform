import { z } from 'zod';
import { isPostgresDatabaseUrl } from '../database/database-url';

const environmentSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    WEB_ORIGIN: z
      .string()
      .url()
      .default('http://localhost:3000')
      .transform((value) => new URL(value).origin),
    DATABASE_URL: z
      .string()
      .min(1)
      .refine(isPostgresDatabaseUrl, {
        message:
          'DATABASE_URL must be a valid postgres or postgresql URL with a host and database name.',
      }),
    GEOFENCE_EVENT_RETENTION_DAYS: z.coerce
      .number()
      .int()
      .min(1)
      .max(365)
      .default(30),
    SUPABASE_URL: z.string().url().optional(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
    SUPABASE_SECRET_KEY: z.string().min(1).optional(),
    INCIDENT_MEDIA_STORAGE_BUCKET: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional(),
  })
  .superRefine((config, context) => {
    const hasUrl = config.SUPABASE_URL !== undefined;
    const hasPublishableKey =
      config.SUPABASE_PUBLISHABLE_KEY !== undefined;
    const hasSecretKey =
      config.SUPABASE_SECRET_KEY !== undefined;
    const hasIncidentMediaStorageBucket =
      config.INCIDENT_MEDIA_STORAGE_BUCKET !== undefined;

    if (hasUrl !== hasPublishableKey) {
      context.addIssue({
        code: 'custom',
        path: [
          hasUrl
            ? 'SUPABASE_PUBLISHABLE_KEY'
            : 'SUPABASE_URL',
        ],
        message:
          'SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured together.',
      });
    }

    if (hasSecretKey && (!hasUrl || !hasPublishableKey)) {
      context.addIssue({
        code: 'custom',
        path: ['SUPABASE_SECRET_KEY'],
        message:
          'SUPABASE_SECRET_KEY requires SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.',
      });
    }

    if (
      hasIncidentMediaStorageBucket &&
      (!hasUrl || !hasPublishableKey || !hasSecretKey)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['INCIDENT_MEDIA_STORAGE_BUCKET'],
        message:
          'INCIDENT_MEDIA_STORAGE_BUCKET requires complete server-side Supabase configuration.',
      });
    }
  });

export type Environment = z.infer<typeof environmentSchema>;

export function validateEnvironment(
  config: Record<string, unknown>,
): Environment {
  const result = environmentSchema.safeParse(config);

  if (!result.success) {
    throw new Error(
      `Invalid environment configuration:\n${z.prettifyError(result.error)}`,
    );
  }

  return result.data;
}
