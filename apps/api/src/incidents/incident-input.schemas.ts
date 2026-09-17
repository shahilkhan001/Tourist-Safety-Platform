import { z } from 'zod';
import {
  ResponderAvailability,
} from '../responders/responder.enums';
import {
  IncidentPriority,
} from './incident.enums';

const capturedAtSchema = z.iso
  .datetime({
    offset: true,
  })
  .transform((value) => new Date(value));

const lifecycleNoteSchema = z
  .string()
  .trim()
  .min(1)
  .max(2000);

export const sosLocationSchema = z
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

export const createSosBodySchema = z
  .object({
    clientRequestId: z
      .string()
      .uuid(),
    location: sosLocationSchema.optional(),
  })
  .strict();

export const triageIncidentBodySchema = z
  .object({
    note: lifecycleNoteSchema,
  })
  .strict();

export const priorityOverrideBodySchema = z
  .object({
    priority: z
      .enum(IncidentPriority)
      .nullable(),
    reason: lifecycleNoteSchema,
  })
  .strict();

export const assignIncidentBodySchema = z
  .object({
    responderUserId: z
      .string()
      .uuid(),
    note: lifecycleNoteSchema,
  })
  .strict();

export const reassignIncidentBodySchema = z
  .object({
    expectedResponderUserId: z
      .string()
      .uuid(),
    responderUserId: z
      .string()
      .uuid(),
    note: lifecycleNoteSchema,
  })
  .strict();

export const updateResponderAvailabilityBodySchema =
  z
    .object({
      availability: z.enum(
        ResponderAvailability,
      ),
      note: lifecycleNoteSchema,
    })
    .strict();

export const startIncidentResponseBodySchema = z
  .object({
    note: lifecycleNoteSchema,
  })
  .strict();

export const resolveIncidentBodySchema = z
  .object({
    note: lifecycleNoteSchema,
  })
  .strict();

export const closeIncidentBodySchema = z
  .object({
    note: lifecycleNoteSchema,
  })
  .strict();

export const submitIncidentFeedbackBodySchema = z
  .object({
    rating: z
      .number()
      .int()
      .min(1)
      .max(5),
    comment: z
      .string()
      .trim()
      .min(1)
      .max(2000)
      .optional(),
  })
  .strict();

export type CreateSosInput =
  z.infer<typeof createSosBodySchema>;

export type SosLocationInput =
  z.infer<typeof sosLocationSchema>;

export type TriageIncidentInput =
  z.infer<typeof triageIncidentBodySchema>;

export type PriorityOverrideInput =
  z.infer<typeof priorityOverrideBodySchema>;

export type AssignIncidentInput =
  z.infer<typeof assignIncidentBodySchema>;

export type ReassignIncidentInput =
  z.infer<typeof reassignIncidentBodySchema>;

export type UpdateResponderAvailabilityInput =
  z.infer<
    typeof updateResponderAvailabilityBodySchema
  >;

export type StartIncidentResponseInput =
  z.infer<typeof startIncidentResponseBodySchema>;

export type ResolveIncidentInput =
  z.infer<typeof resolveIncidentBodySchema>;

export type CloseIncidentInput =
  z.infer<typeof closeIncidentBodySchema>;

export type SubmitIncidentFeedbackInput =
  z.infer<typeof submitIncidentFeedbackBodySchema>;

export const createIncidentTextMessageBodySchema =
  z
    .object({
      clientMessageId: z
        .string()
        .uuid(),
      type: z.literal('TEXT'),
      text: z
        .string()
        .trim()
        .min(1)
        .max(4000),
    })
    .strict();

export const createIncidentVoiceMessageBodySchema =
  z
    .object({
      clientMessageId: z
        .string()
        .uuid(),
    })
    .strict();

export const listIncidentMessagesQuerySchema =
  z
    .object({
      before: z
        .string()
        .uuid()
        .optional(),
      limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(100)
        .default(50),
    })
    .strict();

export type CreateIncidentTextMessageInput =
  z.infer<
    typeof createIncidentTextMessageBodySchema
  >;

export type CreateIncidentVoiceMessageInput =
  z.infer<
    typeof createIncidentVoiceMessageBodySchema
  >;

export type ListIncidentMessagesQuery =
  z.infer<
    typeof listIncidentMessagesQuerySchema
  >;
