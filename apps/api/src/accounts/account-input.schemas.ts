import {
  parsePhoneNumberFromString,
} from 'libphonenumber-js/mobile';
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

const emergencyContactMobileNumberSchema = z
  .string()
  .trim()
  .regex(
    /^\+[1-9]\d{7,14}$/,
    'Mobile number must use international E.164 format, for example +919876543210.',
  )
  .refine(
    (value) => {
      const parsed =
        parsePhoneNumberFromString(value);

      return Boolean(
        parsed &&
          parsed.isValid() &&
          parsed.number === value,
      );
    },
    {
      message:
        'Mobile number must be valid for its international calling code.',
    },
  );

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
    phoneNumber:
      emergencyContactMobileNumberSchema,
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

export const reorderEmergencyContactsSchema = z
  .object({
    contactIds: z
      .array(z.string().uuid())
      .min(1)
      .refine(
        (contactIds) =>
          new Set(contactIds).size ===
          contactIds.length,
        {
          message:
            'Emergency contact IDs must be unique.',
        },
      ),
  })
  .strict();

export type UpdateTouristProfileInput =
  z.infer<typeof updateTouristProfileSchema>;

export type CreateEmergencyContactInput =
  z.infer<typeof createEmergencyContactSchema>;

export type UpdateEmergencyContactInput =
  z.infer<typeof updateEmergencyContactSchema>;

export type ReorderEmergencyContactsInput =
  z.infer<typeof reorderEmergencyContactsSchema>;
