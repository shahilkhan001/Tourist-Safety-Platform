import { z } from 'zod';

export const deleteAccountSchema = z
  .object({
    confirmation: z.literal(
      'DELETE MY ACCOUNT',
    ),
  })
  .strict();

export const updateTouristProfileSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .nullable(),
  })
  .strict();

export const createEmergencyContactSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(160),
    relationship: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .nullable()
      .optional(),
    phoneNumber: z
      .string()
      .trim()
      .min(1)
      .max(32),
    email: z
      .string()
      .trim()
      .email()
      .max(320)
      .nullable()
      .optional(),
  })
  .strict();

export const updateEmergencyContactSchema =
  createEmergencyContactSchema
    .partial()
    .refine(
      (value) =>
        Object.keys(value).length > 0,
      {
        message:
          'At least one emergency-contact field must be provided.',
      },
    );

export type UpdateTouristProfileInput =
  z.infer<typeof updateTouristProfileSchema>;

export type CreateEmergencyContactInput =
  z.infer<typeof createEmergencyContactSchema>;

export type UpdateEmergencyContactInput =
  z.infer<typeof updateEmergencyContactSchema>;
