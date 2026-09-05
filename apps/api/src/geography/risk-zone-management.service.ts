import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  type EntityManager,
  Repository,
  type Geometry,
} from 'typeorm';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { RiskZone } from './entities/risk-zone.entity';
import type {
  RiskZoneCategory,
  RiskZoneSeverity,
} from './geography.enums';
import type {
  CreateRiskZoneInput,
  RiskZoneGeometryInput,
  UpdateRiskZoneInput,
} from './risk-zone-input.schemas';

const RISK_ZONE_RESOURCE_TYPE =
  'RISK_ZONE';

const RISK_ZONE_AUDIT_ACTION = {
  CREATED: 'RISK_ZONE_CREATED',
  UPDATED: 'RISK_ZONE_UPDATED',
  ACTIVATED: 'RISK_ZONE_ACTIVATED',
  DEACTIVATED: 'RISK_ZONE_DEACTIVATED',
} as const;

export interface RiskZoneManagementView {
  id: string;
  coverageRegionId: string;
  createdByUserId: string | null;
  name: string;
  description: string | null;
  category: RiskZoneCategory;
  severity: RiskZoneSeverity;
  geometry: Geometry;
  warningDistanceM: number | null;
  advisoryText: string | null;
  source: string | null;
  sourceReference: string | null;
  isSynthetic: boolean;
  isActive: boolean;
  validFrom: string | null;
  validUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

interface GeometryValidationRow {
  isPolygonal: boolean;
  isTwoDimensional: boolean;
  isNonEmpty: boolean;
  isValid: boolean;
  coordinatesInRange: boolean;
  normalizedGeometry: Geometry | null;
}

interface CoverageContainmentRow {
  isCovered: boolean;
}

@Injectable()
export class RiskZoneManagementService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(RiskZone)
    private readonly riskZoneRepository:
      Repository<RiskZone>,
  ) {}

  async listRiskZones():
    Promise<RiskZoneManagementView[]> {
    const zones =
      await this.riskZoneRepository.find({
        order: {
          createdAt: 'DESC',
          id: 'ASC',
        },
      });

    return zones.map((zone) =>
      this.toView(zone),
    );
  }

  async getRiskZone(
    riskZoneId: string,
  ): Promise<RiskZoneManagementView> {
    const zone =
      await this.requireRiskZone(
        riskZoneId,
        this.riskZoneRepository,
      );

    return this.toView(zone);
  }

  async createRiskZone(
    supervisorUserId: string,
    input: CreateRiskZoneInput,
  ): Promise<RiskZoneManagementView> {
    const geometry =
      await this.validateAndNormalizeGeometry(
        input.geometry,
      );

    const validFrom =
      input.validFrom ?? null;
    const validUntil =
      input.validUntil ?? null;

    this.assertValidityPeriod(
      validFrom,
      validUntil,
    );

    const source =
      input.source ?? null;
    const sourceReference =
      input.sourceReference ?? null;

    this.assertSourceMetadata(
      input.isSynthetic,
      source,
      sourceReference,
    );

    return this.dataSource.transaction(
      async (manager) => {
        await this.assertGeometryCoveredByRegion(
          manager,
          input.coverageRegionId,
          geometry,
        );

        const repository =
          manager.getRepository(RiskZone);

        const zone =
          repository.create({
            coverageRegionId:
              input.coverageRegionId,
            createdByUserId:
              supervisorUserId,
            name: input.name,
            description:
              input.description ?? null,
            category: input.category,
            severity: input.severity,
            geometry,
            warningDistanceM:
              input.warningDistanceM ?? null,
            advisoryText:
              input.advisoryText ?? null,
            source,
            sourceReference,
            isSynthetic:
              input.isSynthetic,
            isActive:
              input.isActive ?? true,
            validFrom,
            validUntil,
          });

        const saved =
          await repository.save(zone);

        await this.writeAudit(
          manager,
          supervisorUserId,
          RISK_ZONE_AUDIT_ACTION.CREATED,
          saved.id,
          {
            coverageRegionId:
              saved.coverageRegionId,
          },
        );

        return this.toView(saved);
      },
    );
  }

  async updateRiskZone(
    supervisorUserId: string,
    riskZoneId: string,
    input: UpdateRiskZoneInput,
  ): Promise<RiskZoneManagementView> {
    const normalizedGeometry =
      input.geometry === undefined
        ? undefined
        : await this.validateAndNormalizeGeometry(
            input.geometry,
          );

    return this.dataSource.transaction(
      async (manager) => {
        const repository =
          manager.getRepository(RiskZone);

        const zone =
          await this.requireRiskZone(
            riskZoneId,
            repository,
          );

        if (
          input.coverageRegionId !==
          undefined
        ) {
          zone.coverageRegionId =
            input.coverageRegionId;
        }

        if (input.name !== undefined) {
          zone.name = input.name;
        }

        if (
          input.description !== undefined
        ) {
          zone.description =
            input.description;
        }

        if (
          input.category !== undefined
        ) {
          zone.category = input.category;
        }

        if (
          input.severity !== undefined
        ) {
          zone.severity = input.severity;
        }

        if (
          normalizedGeometry !== undefined
        ) {
          zone.geometry =
            normalizedGeometry;
        }

        if (
          input.warningDistanceM !==
          undefined
        ) {
          zone.warningDistanceM =
            input.warningDistanceM;
        }

        if (
          input.advisoryText !== undefined
        ) {
          zone.advisoryText =
            input.advisoryText;
        }

        if (
          input.source !== undefined
        ) {
          zone.source = input.source;
        }

        if (
          input.sourceReference !==
          undefined
        ) {
          zone.sourceReference =
            input.sourceReference;
        }

        if (
          input.isSynthetic !== undefined
        ) {
          zone.isSynthetic =
            input.isSynthetic;
        }

        if (
          input.validFrom !== undefined
        ) {
          zone.validFrom =
            input.validFrom;
        }

        if (
          input.validUntil !== undefined
        ) {
          zone.validUntil =
            input.validUntil;
        }

        this.assertValidityPeriod(
          zone.validFrom,
          zone.validUntil,
        );

        this.assertSourceMetadata(
          zone.isSynthetic,
          zone.source,
          zone.sourceReference,
        );

        await this.assertGeometryCoveredByRegion(
          manager,
          zone.coverageRegionId,
          zone.geometry,
        );

        const saved =
          await repository.save(zone);

        await this.writeAudit(
          manager,
          supervisorUserId,
          RISK_ZONE_AUDIT_ACTION.UPDATED,
          saved.id,
          {
            changedFields:
              Object.keys(input).sort(),
          },
        );

        return this.toView(saved);
      },
    );
  }

  async setRiskZoneActive(
    supervisorUserId: string,
    riskZoneId: string,
    isActive: boolean,
  ): Promise<RiskZoneManagementView> {
    return this.dataSource.transaction(
      async (manager) => {
        const repository =
          manager.getRepository(RiskZone);

        const zone =
          await this.requireRiskZone(
            riskZoneId,
            repository,
          );

        if (zone.isActive === isActive) {
          return this.toView(zone);
        }

        const previousIsActive =
          zone.isActive;

        zone.isActive = isActive;

        const saved =
          await repository.save(zone);

        await this.writeAudit(
          manager,
          supervisorUserId,
          isActive
            ? RISK_ZONE_AUDIT_ACTION.ACTIVATED
            : RISK_ZONE_AUDIT_ACTION.DEACTIVATED,
          saved.id,
          {
            previousIsActive,
            isActive,
          },
        );

        return this.toView(saved);
      },
    );
  }

  private async requireRiskZone(
    riskZoneId: string,
    repository: Repository<RiskZone>,
  ): Promise<RiskZone> {
    const zone =
      await repository.findOneBy({
        id: riskZoneId,
      });

    if (!zone) {
      throw new NotFoundException(
        'Risk zone was not found.',
      );
    }

    return zone;
  }

  private assertValidityPeriod(
    validFrom: Date | null,
    validUntil: Date | null,
  ): void {
    if (
      validFrom !== null &&
      validUntil !== null &&
      validUntil.getTime() <=
        validFrom.getTime()
    ) {
      throw new BadRequestException(
        'Risk-zone validity period is invalid.',
      );
    }
  }

  private assertSourceMetadata(
    isSynthetic: boolean,
    source: string | null,
    sourceReference: string | null,
  ): void {
    if (
      !isSynthetic &&
      (
        source === null ||
        sourceReference === null
      )
    ) {
      throw new BadRequestException(
        'Non-synthetic risk zones require both source and source reference.',
      );
    }
  }

  private async assertGeometryCoveredByRegion(
    manager: EntityManager,
    coverageRegionId: string,
    geometry: Geometry,
  ): Promise<void> {
    const rows =
      await manager.query<
        CoverageContainmentRow[]
      >(
        `
          SELECT
            ST_CoveredBy(
              ST_SetSRID(
                ST_GeomFromGeoJSON($1),
                4326
              ),
              region.geometry
            ) AS "isCovered"
          FROM coverage_regions region
          WHERE region.id = $2
        `,
        [
          JSON.stringify(geometry),
          coverageRegionId,
        ],
      );

    const result = rows[0];

    if (!result) {
      throw new BadRequestException(
        'Coverage region was not found.',
      );
    }

    if (!result.isCovered) {
      throw new BadRequestException(
        'Risk-zone geometry must be covered by the selected coverage region.',
      );
    }
  }

  private async writeAudit(
    manager: EntityManager,
    actorUserId: string,
    action: string,
    resourceId: string,
    metadata:
      Record<string, unknown> | null,
  ): Promise<void> {
    const repository =
      manager.getRepository(AuditLog);

    const auditLog =
      repository.create({
        actorUserId,
        action,
        resourceType:
          RISK_ZONE_RESOURCE_TYPE,
        resourceId,
        metadata,
      });

    await repository.save(auditLog);
  }

  private async validateAndNormalizeGeometry(
    geometry: RiskZoneGeometryInput,
  ): Promise<Geometry> {
    let rows: GeometryValidationRow[];

    try {
      rows =
        await this.dataSource.query<
          GeometryValidationRow[]
        >(
          `
            WITH parsed AS (
              SELECT ST_SetSRID(
                ST_GeomFromGeoJSON($1),
                4326
              ) AS geometry
            ),
            inspected AS (
              SELECT
                geometry,
                ST_GeometryType(geometry) IN (
                  'ST_Polygon',
                  'ST_MultiPolygon'
                ) AS "isPolygonal",
                ST_NDims(geometry) = 2
                  AS "isTwoDimensional",
                NOT ST_IsEmpty(geometry)
                  AS "isNonEmpty",
                ST_IsValid(geometry)
                  AS "isValid",
                (
                  ST_XMin(Box3D(geometry)) >= -180
                  AND
                  ST_XMax(Box3D(geometry)) <= 180
                  AND
                  ST_YMin(Box3D(geometry)) >= -90
                  AND
                  ST_YMax(Box3D(geometry)) <= 90
                ) AS "coordinatesInRange"
              FROM parsed
            )
            SELECT
              "isPolygonal",
              "isTwoDimensional",
              "isNonEmpty",
              "isValid",
              "coordinatesInRange",
              CASE
                WHEN
                  "isPolygonal"
                  AND "isTwoDimensional"
                  AND "isNonEmpty"
                  AND "isValid"
                  AND "coordinatesInRange"
                THEN ST_AsGeoJSON(
                  ST_Multi(geometry)
                )::jsonb
                ELSE NULL
              END AS "normalizedGeometry"
            FROM inspected
          `,
          [
            JSON.stringify(geometry),
          ],
        );
    } catch {
      throw new BadRequestException(
        'Risk-zone geometry is invalid.',
      );
    }

    const result = rows[0];

    if (
      !result ||
      !result.isPolygonal ||
      !result.isTwoDimensional ||
      !result.isNonEmpty ||
      !result.isValid ||
      !result.coordinatesInRange ||
      result.normalizedGeometry === null
    ) {
      throw new BadRequestException(
        'Risk-zone geometry is invalid.',
      );
    }

    return result.normalizedGeometry;
  }

  private toView(
    zone: RiskZone,
  ): RiskZoneManagementView {
    return {
      id: zone.id,
      coverageRegionId:
        zone.coverageRegionId,
      createdByUserId:
        zone.createdByUserId,
      name: zone.name,
      description: zone.description,
      category: zone.category,
      severity: zone.severity,
      geometry: zone.geometry,
      warningDistanceM:
        zone.warningDistanceM,
      advisoryText:
        zone.advisoryText,
      source: zone.source,
      sourceReference:
        zone.sourceReference,
      isSynthetic:
        zone.isSynthetic,
      isActive: zone.isActive,
      validFrom:
        zone.validFrom?.toISOString() ??
        null,
      validUntil:
        zone.validUntil?.toISOString() ??
        null,
      createdAt:
        zone.createdAt.toISOString(),
      updatedAt:
        zone.updatedAt.toISOString(),
    };
  }
}
