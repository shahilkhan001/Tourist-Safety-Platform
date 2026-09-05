import {
  INestApplication,
} from '@nestjs/common';
import {
  Test,
  TestingModule,
} from '@nestjs/testing';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import type {
  AuthProvider,
} from '../src/auth/auth-provider';
import { AUTH_PROVIDER } from '../src/auth/auth.constants';
import { GeographyService } from '../src/geography/geography.service';
import {
  RiskZoneCategory,
  RiskZoneSeverity,
} from '../src/geography/geography.enums';

const coverageRegionId =
  '50000000-0000-4000-8000-000000000001';

const currentZoneId =
  '50000000-0000-4000-8000-000000000002';

const expiredZoneId =
  '50000000-0000-4000-8000-000000000003';

const inactiveZoneId =
  '50000000-0000-4000-8000-000000000004';

const evaluationTime =
  new Date('2026-09-05T12:00:00.000Z');

describe('GeographyService PostGIS evaluation (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let geographyService: GeographyService;

  const authProvider: AuthProvider = {
    verifyAccessToken: jest.fn(),
    deleteAuthUser: jest.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(AUTH_PROVIDER)
        .useValue(authProvider)
        .compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    dataSource = app.get(DataSource);
    geographyService = app.get(GeographyService);
  });

  beforeEach(async () => {
    await dataSource.query(`
      TRUNCATE TABLE
        risk_zones,
        coverage_regions
      CASCADE
    `);
  });

  afterAll(async () => {
    await app.close();
  });

  async function insertCoverageRegion(
    isActive = true,
  ): Promise<void> {
    await dataSource.query(
      `
        INSERT INTO coverage_regions (
          id,
          name,
          state,
          district,
          coverage_type,
          geometry,
          source_metadata,
          is_active
        )
        VALUES (
          $1,
          'Gangtok Test Coverage',
          'Sikkim',
          'Gangtok',
          'HAZARD_DATASET',
          ST_Multi(
            ST_MakeEnvelope(
              88.60,
              27.31,
              88.64,
              27.35,
              4326
            )
          ),
          '{"source":"synthetic-e2e"}'::jsonb,
          $2
        )
      `,
      [
        coverageRegionId,
        isActive,
      ],
    );
  }

  async function insertRiskZone(options: {
    id: string;
    name: string;
    severity: RiskZoneSeverity;
    isActive?: boolean;
    validFrom?: Date | null;
    validUntil?: Date | null;
  }): Promise<void> {
    await dataSource.query(
      `
        INSERT INTO risk_zones (
          id,
          coverage_region_id,
          name,
          description,
          category,
          severity,
          geometry,
          warning_distance_m,
          advisory_text,
          source,
          source_reference,
          is_synthetic,
          is_active,
          valid_from,
          valid_until
        )
        VALUES (
          $1,
          $2,
          $3,
          'Synthetic geography E2E zone',
          $4,
          $5,
          ST_Multi(
            ST_MakeEnvelope(
              88.610,
              27.320,
              88.620,
              27.330,
              4326
            )
          ),
          1500,
          'Use caution in this synthetic test zone.',
          'Synthetic E2E fixture',
          'stage5-geography-e2e',
          true,
          $6,
          $7,
          $8
        )
      `,
      [
        options.id,
        coverageRegionId,
        options.name,
        RiskZoneCategory.LANDSLIDE,
        options.severity,
        options.isActive ?? true,
        options.validFrom ?? null,
        options.validUntil ?? null,
      ],
    );
  }

  it('distinguishes mapped coverage from an unsupported area', async () => {
    await insertCoverageRegion();

    const covered =
      await geographyService.evaluatePoint({
        latitude: 27.325,
        longitude: 88.615,
        nearbyRadiusM: 5000,
        at: evaluationTime,
      });

    expect(covered.coverage.available).toBe(true);
    expect(covered.coverage.regions).toHaveLength(1);
    expect(covered.coverage.regions[0]).toMatchObject({
      id: coverageRegionId,
      state: 'Sikkim',
      district: 'Gangtok',
      coverageType: 'HAZARD_DATASET',
    });

    const unsupported =
      await geographyService.evaluatePoint({
        latitude: 28.614,
        longitude: 77.209,
        nearbyRadiusM: 5000,
        at: evaluationTime,
      });

    expect(unsupported.coverage).toEqual({
      available: false,
      regions: [],
    });
    expect(unsupported.nearbyZones).toEqual([]);
  });

  it('does not report inactive coverage as mapped coverage', async () => {
    await insertCoverageRegion(false);

    const result =
      await geographyService.evaluatePoint({
        latitude: 27.325,
        longitude: 88.615,
        nearbyRadiusM: 5000,
        at: evaluationTime,
      });

    expect(result.coverage).toEqual({
      available: false,
      regions: [],
    });

    expect(result.nearbyZones)
      .toEqual([]);
  });

  it('treats a risk-zone boundary point as inside', async () => {
    await insertCoverageRegion();
    await insertRiskZone({
      id: currentZoneId,
      name: 'Boundary Test Zone',
      severity: RiskZoneSeverity.HIGH,
    });

    const result =
      await geographyService.evaluatePoint({
        latitude: 27.325,
        longitude: 88.610,
        nearbyRadiusM: 5000,
        at: evaluationTime,
      });

    expect(result.nearbyZones).toHaveLength(1);
    expect(result.nearbyZones[0].inside).toBe(true);
    expect(
      result.nearbyZones[0].distanceToBoundaryM,
    ).toBeCloseTo(0, 3);
  });

  it('returns a containing zone when the requested radius is zero', async () => {
    await insertCoverageRegion();

    await insertRiskZone({
      id: currentZoneId,
      name: 'Zero Radius Containing Zone',
      severity: RiskZoneSeverity.HIGH,
    });

    const result =
      await geographyService.evaluatePoint({
        latitude: 27.325,
        longitude: 88.615,
        nearbyRadiusM: 0,
        at: evaluationTime,
      });

    expect(result.coverage.available).toBe(true);
    expect(result.nearbyZones).toHaveLength(1);
    expect(result.nearbyZones[0]).toMatchObject({
      id: currentZoneId,
      inside: true,
    });

    expect(
      result.nearbyZones[0].distanceToBoundaryM,
    ).toBeGreaterThan(0);
  });

  it('returns an outside zone only when it is within the requested radius', async () => {
    await insertCoverageRegion();

    await insertRiskZone({
      id: currentZoneId,
      name: 'Nearby Outside Zone',
      severity: RiskZoneSeverity.HIGH,
    });

    const nearby =
      await geographyService.evaluatePoint({
        latitude: 27.325,
        longitude: 88.621,
        nearbyRadiusM: 200,
        at: evaluationTime,
      });

    expect(nearby.coverage.available).toBe(true);
    expect(nearby.nearbyZones).toHaveLength(1);
    expect(nearby.nearbyZones[0]).toMatchObject({
      id: currentZoneId,
      inside: false,
      severity: RiskZoneSeverity.HIGH,
    });

    expect(
      nearby.nearbyZones[0].distanceToBoundaryM,
    ).toBeGreaterThan(80);

    expect(
      nearby.nearbyZones[0].distanceToBoundaryM,
    ).toBeLessThan(120);

    const beyondRadius =
      await geographyService.evaluatePoint({
        latitude: 27.325,
        longitude: 88.621,
        nearbyRadiusM: 50,
        at: evaluationTime,
      });

    expect(beyondRadius.coverage.available).toBe(true);
    expect(beyondRadius.nearbyZones).toEqual([]);
  });

  it('uses inclusive validFrom and exclusive validUntil boundaries', async () => {
    await insertCoverageRegion();

    await insertRiskZone({
      id: currentZoneId,
      name: 'Starts At Evaluation Time',
      severity: RiskZoneSeverity.HIGH,
      validFrom: evaluationTime,
      validUntil:
        new Date(
          '2026-09-06T12:00:00.000Z',
        ),
    });

    await insertRiskZone({
      id: expiredZoneId,
      name: 'Ends At Evaluation Time',
      severity:
        RiskZoneSeverity.MODERATE,
      validFrom:
        new Date(
          '2026-09-01T00:00:00.000Z',
        ),
      validUntil: evaluationTime,
    });

    const result =
      await geographyService.evaluatePoint({
        latitude: 27.325,
        longitude: 88.615,
        nearbyRadiusM: 5000,
        at: evaluationTime,
      });

    const startsNow =
      result.nearbyZones.find(
        (zone) =>
          zone.id === currentZoneId,
      );

    const endsNow =
      result.nearbyZones.find(
        (zone) =>
          zone.id === expiredZoneId,
      );

    expect(startsNow?.isValid)
      .toBe(true);

    expect(endsNow?.isValid)
      .toBe(false);
  });

  it('returns geographic severity and temporal validity', async () => {
    await insertCoverageRegion();

    await insertRiskZone({
      id: currentZoneId,
      name: 'Current Extreme Zone',
      severity: RiskZoneSeverity.EXTREME,
      validFrom: new Date('2026-09-01T00:00:00.000Z'),
      validUntil: new Date('2026-09-10T00:00:00.000Z'),
    });

    await insertRiskZone({
      id: expiredZoneId,
      name: 'Expired Moderate Zone',
      severity: RiskZoneSeverity.MODERATE,
      validUntil: new Date('2026-09-01T00:00:00.000Z'),
    });

    await insertRiskZone({
      id: inactiveZoneId,
      name: 'Inactive Zone',
      severity: RiskZoneSeverity.HIGH,
      isActive: false,
    });

    const result =
      await geographyService.evaluatePoint({
        latitude: 27.325,
        longitude: 88.615,
        nearbyRadiusM: 5000,
        at: evaluationTime,
      });

    expect(result.nearbyZones).toHaveLength(2);

    const current = result.nearbyZones.find(
      (zone) => zone.id === currentZoneId,
    );

    const expired = result.nearbyZones.find(
      (zone) => zone.id === expiredZoneId,
    );

    expect(current).toMatchObject({
      severity: RiskZoneSeverity.EXTREME,
      inside: true,
      isValid: true,
    });

    expect(expired).toMatchObject({
      severity: RiskZoneSeverity.MODERATE,
      inside: true,
      isValid: false,
    });

    expect(
      result.nearbyZones.some(
        (zone) => zone.id === inactiveZoneId,
      ),
    ).toBe(false);
  });

  it('rejects invalid coordinates and negative search distance', async () => {
    await expect(
      geographyService.evaluatePoint({
        latitude: 91,
        longitude: 88.615,
        nearbyRadiusM: 5000,
      }),
    ).rejects.toThrow(
      'Latitude must be between -90 and 90.',
    );

    await expect(
      geographyService.evaluatePoint({
        latitude: 27.325,
        longitude: 181,
        nearbyRadiusM: 5000,
      }),
    ).rejects.toThrow(
      'Longitude must be between -180 and 180.',
    );

    await expect(
      geographyService.evaluatePoint({
        latitude: 27.325,
        longitude: 88.615,
        nearbyRadiusM: -1,
      }),
    ).rejects.toThrow(
      'Nearby radius must be a non-negative number of metres.',
    );

    await expect(
      geographyService.evaluatePoint({
        latitude: 27.325,
        longitude: 88.615,
        nearbyRadiusM: 50_001,
      }),
    ).rejects.toThrow(
      'Nearby radius must not exceed 50000 metres.',
    );
  });
});
