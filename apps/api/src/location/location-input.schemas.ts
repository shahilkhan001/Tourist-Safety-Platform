import { z } from 'zod';

const capturedAtSchema = z
  .iso
  .datetime({
    offset: true,
  })
  .transform((value) => new Date(value));

export const submitCurrentLocationBodySchema = z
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
    accuracyM: z
      .number()
      .finite()
      .min(0),
    capturedAt: capturedAtSchema,
  })
  .strict();
