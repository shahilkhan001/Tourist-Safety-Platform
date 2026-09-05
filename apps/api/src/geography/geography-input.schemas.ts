import { z } from 'zod';

const dateTimeSchema = z
  .iso
  .datetime({
    offset: true,
  })
  .transform((value) => new Date(value));

export const evaluatePointBodySchema = z
  .object({
    latitude: z
      .number()
      .finite()
      .min(-90)
      .max(90),
    longitude: z
      .number()
      .finite()
      .min(-180)
      .max(180),
    nearbyRadiusM: z
      .number()
      .finite()
      .min(0)
      .max(50_000),
    at: dateTimeSchema.optional(),
  })
  .strict();
