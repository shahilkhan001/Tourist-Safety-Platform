import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import type {
  CoverageRegionMatch,
  EvaluatePointInput,
  PointGeographyEvaluation,
  RiskZoneEvaluation,
} from './geography.types';

interface CoverageRow {
  id: string;
  name: string;
  state: string | null;
  district: string | null;
  coverageType: string;
}

const MAX_NEARBY_RADIUS_M = 50_000;

interface RiskZoneRow {
  id: string;
  coverageRegionId: string;
  name: string;
  description: string | null;
  category: RiskZoneEvaluation['category'];
  severity: RiskZoneEvaluation['severity'];
  inside: boolean;
  distanceToBoundaryM: number;
  warningDistanceM: number | null;
  advisoryText: string | null;
  source: string | null;
  sourceReference: string | null;
  isSynthetic: boolean;
  validFrom: Date | null;
  validUntil: Date | null;
  isValid: boolean;
}

@Injectable()
export class GeographyService {
  constructor(
    private readonly dataSource: DataSource,
  ) {}

  async evaluatePoint(
    input: EvaluatePointInput,
  ): Promise<PointGeographyEvaluation> {
    this.validateInput(input);

    const evaluatedAt = input.at ?? new Date();

    if (Number.isNaN(evaluatedAt.getTime())) {
      throw new BadRequestException(
        'Evaluation time must be a valid date.',
      );
    }

    const coverageRows = await this.dataSource.query<CoverageRow[]>(
      `
        WITH input_point AS (
          SELECT ST_SetSRID(
            ST_MakePoint($1, $2),
            4326
          ) AS geometry
        )
        SELECT
          region.id,
          region.name,
          region.state,
          region.district,
          region.coverage_type AS "coverageType"
        FROM coverage_regions region
        CROSS JOIN input_point
        WHERE region.is_active = true
          AND ST_Covers(
            region.geometry,
            input_point.geometry
          )
        ORDER BY region.name, region.id
      `,
      [
        input.longitude,
        input.latitude,
      ],
    );

    const regions: CoverageRegionMatch[] =
      coverageRows.map((row) => ({
        id: row.id,
        name: row.name,
        state: row.state,
        district: row.district,
        coverageType: row.coverageType,
      }));

    if (regions.length === 0) {
      return {
        point: {
          latitude: input.latitude,
          longitude: input.longitude,
        },
        evaluatedAt: evaluatedAt.toISOString(),
        coverage: {
          available: false,
          regions: [],
        },
        nearbyZones: [],
      };
    }

    const coverageRegionIds =
      regions.map((region) => region.id);

    const zoneRows = await this.dataSource.query<RiskZoneRow[]>(
      `
        WITH input_point AS (
          SELECT ST_SetSRID(
            ST_MakePoint($1, $2),
            4326
          ) AS geometry
        ),
        search_area AS (
          SELECT
            geometry,
            CASE
              WHEN $4 = 0 THEN geometry
              ELSE ST_Buffer(
                geometry::geography,
                $4
              )::geometry
            END AS nearby_bounds
          FROM input_point
        )
        SELECT
          zone.id,
          zone.coverage_region_id AS "coverageRegionId",
          zone.name,
          zone.description,
          zone.category,
          zone.severity,
          ST_Covers(
            zone.geometry,
            search_area.geometry
          ) AS "inside",
          ST_Distance(
            ST_Boundary(zone.geometry)::geography,
            search_area.geometry::geography
          ) AS "distanceToBoundaryM",
          zone.warning_distance_m AS "warningDistanceM",
          zone.advisory_text AS "advisoryText",
          zone.source,
          zone.source_reference AS "sourceReference",
          zone.is_synthetic AS "isSynthetic",
          zone.valid_from AS "validFrom",
          zone.valid_until AS "validUntil",
          (
            (zone.valid_from IS NULL OR zone.valid_from <= $3::timestamptz)
            AND
            (zone.valid_until IS NULL OR $3::timestamptz < zone.valid_until)
          ) AS "isValid"
        FROM risk_zones zone
        CROSS JOIN search_area
        WHERE zone.is_active = true
          AND zone.coverage_region_id = ANY($5::uuid[])
          AND zone.geometry && search_area.nearby_bounds
          AND ST_DWithin(
            zone.geometry::geography,
            search_area.geometry::geography,
            $4
          )
        ORDER BY
          ST_Distance(
            zone.geometry::geography,
            search_area.geometry::geography
          ),
          zone.name,
          zone.id
      `,
      [
        input.longitude,
        input.latitude,
        evaluatedAt.toISOString(),
        input.nearbyRadiusM,
        coverageRegionIds,
      ],
    );

    return {
      point: {
        latitude: input.latitude,
        longitude: input.longitude,
      },
      evaluatedAt: evaluatedAt.toISOString(),
      coverage: {
        available: true,
        regions,
      },
      nearbyZones: zoneRows.map((row) => ({
        id: row.id,
        coverageRegionId: row.coverageRegionId,
        name: row.name,
        description: row.description,
        category: row.category,
        severity: row.severity,
        inside: row.inside,
        distanceToBoundaryM:
          Number(row.distanceToBoundaryM),
        warningDistanceM: row.warningDistanceM,
        advisoryText: row.advisoryText,
        source: row.source,
        sourceReference: row.sourceReference,
        isSynthetic: row.isSynthetic,
        validFrom:
          row.validFrom?.toISOString() ?? null,
        validUntil:
          row.validUntil?.toISOString() ?? null,
        isValid: row.isValid,
      })),
    };
  }

  private validateInput(
    input: EvaluatePointInput,
  ): void {
    if (
      !Number.isFinite(input.latitude) ||
      input.latitude < -90 ||
      input.latitude > 90
    ) {
      throw new BadRequestException(
        'Latitude must be between -90 and 90.',
      );
    }

    if (
      !Number.isFinite(input.longitude) ||
      input.longitude < -180 ||
      input.longitude > 180
    ) {
      throw new BadRequestException(
        'Longitude must be between -180 and 180.',
      );
    }

    if (
      !Number.isFinite(input.nearbyRadiusM) ||
      input.nearbyRadiusM < 0
    ) {
      throw new BadRequestException(
        'Nearby radius must be a non-negative number of metres.',
      );
    }

    if (input.nearbyRadiusM > MAX_NEARBY_RADIUS_M) {
      throw new BadRequestException(
        `Nearby radius must not exceed ${MAX_NEARBY_RADIUS_M} metres.`,
      );
    }
  }
}
