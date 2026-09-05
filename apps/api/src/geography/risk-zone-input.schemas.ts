import { z } from 'zod';
import {
  RiskZoneCategory,
  RiskZoneSeverity,
} from './geography.enums';

const dateTimeSchema = z
  .iso
  .datetime({
    offset: true,
  })
  .transform((value) => new Date(value));

const POSTGRES_INTEGER_MAX = 2_147_483_647;

const polygonGeometrySchema = z
  .object({
    type: z.literal('Polygon'),
    coordinates: z.array(z.unknown()).min(1),
  })
  .strict();

const multiPolygonGeometrySchema = z
  .object({
    type: z.literal('MultiPolygon'),
    coordinates: z.array(z.unknown()).min(1),
  })
  .strict();

export const riskZoneGeometrySchema =
  z.discriminatedUnion('type', [
    polygonGeometrySchema,
    multiPolygonGeometrySchema,
  ]);

export const createRiskZoneSchema = z
  .object({
    coverageRegionId: z.string().uuid(),
    name: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).nullable().optional(),
    category: z.nativeEnum(RiskZoneCategory),
    severity: z.nativeEnum(RiskZoneSeverity),
    geometry: riskZoneGeometrySchema,
    warningDistanceM: z
      .number()
      .int()
      .nonnegative()
      .max(POSTGRES_INTEGER_MAX)
      .nullable()
      .optional(),
    advisoryText: z.string().trim().min(1).nullable().optional(),
    source: z.string().trim().min(1).max(255).nullable().optional(),
    sourceReference: z.string().trim().min(1).nullable().optional(),
    isSynthetic: z.boolean(),
    isActive: z.boolean().optional(),
    validFrom: dateTimeSchema.nullable().optional(),
    validUntil: dateTimeSchema.nullable().optional(),
  })
  .strict();

export const updateRiskZoneSchema = z
  .object({
    coverageRegionId: z.string().uuid().optional(),
    name: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().min(1).nullable().optional(),
    category: z.nativeEnum(RiskZoneCategory).optional(),
    severity: z.nativeEnum(RiskZoneSeverity).optional(),
    geometry: riskZoneGeometrySchema.optional(),
    warningDistanceM: z
      .number()
      .int()
      .nonnegative()
      .max(POSTGRES_INTEGER_MAX)
      .nullable()
      .optional(),
    advisoryText: z.string().trim().min(1).nullable().optional(),
    source: z.string().trim().min(1).max(255).nullable().optional(),
    sourceReference: z.string().trim().min(1).nullable().optional(),
    isSynthetic: z.boolean().optional(),
    validFrom: dateTimeSchema.nullable().optional(),
    validUntil: dateTimeSchema.nullable().optional(),
  })
  .strict()
  .refine(
    (value) => Object.keys(value).length > 0,
    {
      message: 'At least one field must be provided.',
    },
  );

export const setRiskZoneActivationSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export type RiskZoneGeometryInput =
  z.infer<typeof riskZoneGeometrySchema>;

export type CreateRiskZoneInput =
  z.infer<typeof createRiskZoneSchema>;

export type UpdateRiskZoneInput =
  z.infer<typeof updateRiskZoneSchema>;

export type SetRiskZoneActivationInput =
  z.infer<typeof setRiskZoneActivationSchema>;
