import type {
  INestApplication,
} from '@nestjs/common';
import {
  Test,
  type TestingModule,
} from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import {
  UserRole,
  UserStatus,
} from '../src/accounts/account.enums';
import { AppModule } from '../src/app.module';
import type {
  AuthProvider,
  VerifiedAuthIdentity,
} from '../src/auth/auth-provider';
import { AUTH_PROVIDER } from '../src/auth/auth.constants';
import { configureApplication } from '../src/configure-app';

const applicationUserId =
  '70000000-0000-4000-8000-000000000001';

const authUserId =
  '70000000-0000-4000-8000-000000000002';

const coverageRegionId =
  '70000000-0000-4000-8000-000000000003';

const validToken =
  'valid-risk-zone-management-token';

describe('Risk-zone SOC management API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const identity: VerifiedAuthIdentity = {
    authUserId,
    email: 'soc-geography@example.com',
    authenticationMethods: [],
  };

  const authProvider: AuthProvider = {
    verifyAccessToken: jest.fn(
      async (
        accessToken: string,
      ): Promise<VerifiedAuthIdentity> => {
        if (accessToken !== validToken) {
          throw new Error(
            'Unexpected token in SOC risk-zone test.',
          );
        }

        return identity;
      },
    ),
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

    app =
      moduleFixture.createNestApplication();

    configureApplication(app);

    await app.init();

    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await dataSource.query(`
      TRUNCATE TABLE
        audit_logs,
        risk_zones,
        coverage_regions,
        account_deletion_requests,
        emergency_contacts,
        tourist_profiles,
        users
      CASCADE
    `);

    jest.clearAllMocks();

    await insertCoverageRegion();
  });

  afterAll(async () => {
    await app.close();
  });

  async function insertApplicationUser(
    role: UserRole,
  ): Promise<void> {
    await dataSource.query(
      `
        INSERT INTO users (
          id,
          auth_user_id,
          role,
          status
        )
        VALUES ($1, $2, $3, $4)
      `,
      [
        applicationUserId,
        authUserId,
        role,
        UserStatus.ACTIVE,
      ],
    );
  }

  async function insertCoverageRegion():
    Promise<void> {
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
          'Gangtok SOC Test Coverage',
          'Sikkim',
          'Gangtok',
          'HAZARD_DATASET',
          ST_Multi(
            ST_MakeEnvelope(
              88.50,
              27.20,
              88.80,
              27.50,
              4326
            )
          ),
          '{"source":"synthetic-soc-e2e"}'::jsonb,
          true
        )
      `,
      [coverageRegionId],
    );
  }

  function authorizationHeader() {
    return {
      Authorization:
        `Bearer ${validToken}`,
    };
  }

  function validCreateBody() {
    return {
      coverageRegionId,
      name:
        'Synthetic Landslide Demo Zone',
      description:
        'Synthetic Stage 5 test polygon.',
      category: 'LANDSLIDE',
      severity: 'HIGH',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [88.61, 27.32],
            [88.62, 27.32],
            [88.62, 27.33],
            [88.61, 27.33],
            [88.61, 27.32],
          ],
        ],
      },
      warningDistanceM: 1200,
      advisoryText:
        'Use caution in this synthetic test area.',
      source:
        'Synthetic Stage 5 E2E fixture',
      sourceReference:
        'risk-zone-management.e2e-spec.ts',
      isSynthetic: true,
      validFrom:
        '2026-09-01T00:00:00.000Z',
      validUntil:
        '2026-10-01T00:00:00.000Z',
    };
  }

  async function createZoneAsSupervisor() {
    await insertApplicationUser(
      UserRole.SOC_SUPERVISOR,
    );

    return request(app.getHttpServer())
      .post('/api/v1/soc/risk-zones')
      .set(authorizationHeader())
      .send(validCreateBody())
      .expect(201);
  }

  it('lets a supervisor create a valid normalized MultiPolygon with creator attribution', async () => {
    const response =
      await createZoneAsSupervisor();

    expect(response.body).toMatchObject({
      coverageRegionId,
      createdByUserId:
        applicationUserId,
      name:
        'Synthetic Landslide Demo Zone',
      category: 'LANDSLIDE',
      severity: 'HIGH',
      isSynthetic: true,
      isActive: true,
    });

    expect(response.body.geometry.type)
      .toBe('MultiPolygon');

    const rows = await dataSource.query<
      Array<{
        geometryType: string;
        geometryValid: boolean;
        createdByUserId: string;
      }>
    >(
      `
        SELECT
          ST_GeometryType(geometry)
            AS "geometryType",
          ST_IsValid(geometry)
            AS "geometryValid",
          created_by_user_id
            AS "createdByUserId"
        FROM risk_zones
        WHERE id = $1
      `,
      [response.body.id],
    );

    expect(rows).toEqual([
      {
        geometryType:
          'ST_MultiPolygon',
        geometryValid: true,
        createdByUserId:
          applicationUserId,
      },
    ]);
  });

  it('lets an operator read zones but denies mutation', async () => {
    await insertApplicationUser(
      UserRole.SOC_OPERATOR,
    );

    await request(app.getHttpServer())
      .get('/api/v1/soc/risk-zones')
      .set(authorizationHeader())
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/soc/risk-zones')
      .set(authorizationHeader())
      .send(validCreateBody())
      .expect(403);
  });

  it('denies Tourist and Responder risk-zone mutation', async () => {
    for (const role of [
      UserRole.TOURIST,
      UserRole.RESPONDER,
    ]) {
      await dataSource.query(
        'DELETE FROM users',
      );

      await insertApplicationUser(role);

      await request(app.getHttpServer())
        .post('/api/v1/soc/risk-zones')
        .set(authorizationHeader())
        .send(validCreateBody())
        .expect(403);
    }
  });

  it('rejects risk-zone geometry outside its selected coverage region on create and update', async () => {
    await insertApplicationUser(
      UserRole.SOC_SUPERVISOR,
    );

    const outsideGeometry = {
      type: 'Polygon' as const,
      coordinates: [
        [
          [88.90, 27.60],
          [88.91, 27.60],
          [88.91, 27.61],
          [88.90, 27.61],
          [88.90, 27.60],
        ],
      ],
    };

    await request(app.getHttpServer())
      .post('/api/v1/soc/risk-zones')
      .set(authorizationHeader())
      .send({
        ...validCreateBody(),
        geometry: outsideGeometry,
      })
      .expect(400);

    const emptyRows =
      await dataSource.query<
        Array<{ count: string }>
      >(
        `
          SELECT count(*)::text AS count
          FROM risk_zones
        `,
      );

    expect(emptyRows[0].count).toBe('0');

    const created =
      await request(app.getHttpServer())
        .post('/api/v1/soc/risk-zones')
        .set(authorizationHeader())
        .send(validCreateBody())
        .expect(201);

    await request(app.getHttpServer())
      .patch(
        `/api/v1/soc/risk-zones/${created.body.id}`,
      )
      .set(authorizationHeader())
      .send({
        geometry: outsideGeometry,
      })
      .expect(400);

    const auditRows =
      await dataSource.query<
        Array<{ action: string }>
      >(
        `
          SELECT action
          FROM audit_logs
          WHERE resource_id = $1
        `,
        [created.body.id],
      );

    expect(auditRows).toEqual([
      {
        action: 'RISK_ZONE_CREATED',
      },
    ]);
  });

  it('rejects invalid polygon geometry', async () => {
    await insertApplicationUser(
      UserRole.SOC_SUPERVISOR,
    );

    const body = validCreateBody();

    body.geometry = {
      type: 'Polygon',
      coordinates: [
        [
          [88.61, 27.32],
          [88.62, 27.33],
          [88.62, 27.32],
          [88.61, 27.33],
          [88.61, 27.32],
        ],
      ],
    };

    await request(app.getHttpServer())
      .post('/api/v1/soc/risk-zones')
      .set(authorizationHeader())
      .send(body)
      .expect(400);

    const count =
      await dataSource.query<
        Array<{ count: string }>
      >(
        `
          SELECT count(*)::text AS count
          FROM risk_zones
        `,
      );

    expect(count[0].count).toBe('0');
  });

  it('requires defensible source metadata for a non-synthetic zone', async () => {
    await insertApplicationUser(
      UserRole.SOC_SUPERVISOR,
    );

    const body = {
      ...validCreateBody(),
      isSynthetic: false,
      source: null,
      sourceReference: null,
    };

    await request(app.getHttpServer())
      .post('/api/v1/soc/risk-zones')
      .set(authorizationHeader())
      .send(body)
      .expect(400);
  });

  it('rejects impossible validity timestamps and warning distances outside the database integer range', async () => {
    await insertApplicationUser(
      UserRole.SOC_SUPERVISOR,
    );

    await request(app.getHttpServer())
      .post('/api/v1/soc/risk-zones')
      .set(authorizationHeader())
      .send({
        ...validCreateBody(),
        validFrom:
          '2026-02-31T00:00:00.000Z',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/soc/risk-zones')
      .set(authorizationHeader())
      .send({
        ...validCreateBody(),
        warningDistanceM:
          2_147_483_648,
      })
      .expect(400);
  });

  it('validates effective validity periods during updates', async () => {
    const created =
      await createZoneAsSupervisor();

    await request(app.getHttpServer())
      .patch(
        `/api/v1/soc/risk-zones/${created.body.id}`,
      )
      .set(authorizationHeader())
      .send({
        validUntil:
          '2026-08-01T00:00:00.000Z',
      })
      .expect(400);
  });

  it('lets a supervisor deactivate and reactivate a risk zone', async () => {
    const created =
      await createZoneAsSupervisor();

    const deactivated =
      await request(app.getHttpServer())
        .patch(
          `/api/v1/soc/risk-zones/${created.body.id}/activation`,
        )
        .set(authorizationHeader())
        .send({
          isActive: false,
        })
        .expect(200);

    expect(
      deactivated.body.isActive,
    ).toBe(false);

    const reactivated =
      await request(app.getHttpServer())
        .patch(
          `/api/v1/soc/risk-zones/${created.body.id}/activation`,
        )
        .set(authorizationHeader())
        .send({
          isActive: true,
        })
        .expect(200);

    expect(
      reactivated.body.isActive,
    ).toBe(true);
  });

  it('records authenticated supervisor audit entries for successful risk-zone mutations', async () => {
    const created =
      await createZoneAsSupervisor();

    await request(app.getHttpServer())
      .patch(
        `/api/v1/soc/risk-zones/${created.body.id}`,
      )
      .set(authorizationHeader())
      .send({
        severity: 'MODERATE',
      })
      .expect(200);

    await request(app.getHttpServer())
      .patch(
        `/api/v1/soc/risk-zones/${created.body.id}/activation`,
      )
      .set(authorizationHeader())
      .send({
        isActive: false,
      })
      .expect(200);

    await request(app.getHttpServer())
      .patch(
        `/api/v1/soc/risk-zones/${created.body.id}/activation`,
      )
      .set(authorizationHeader())
      .send({
        isActive: true,
      })
      .expect(200);

    const auditRows =
      await dataSource.query<
        Array<{
          actorUserId: string;
          action: string;
          resourceType: string;
          resourceId: string;
          metadata: Record<string, unknown> | null;
        }>
      >(
        `
          SELECT
            actor_user_id AS "actorUserId",
            action,
            resource_type AS "resourceType",
            resource_id AS "resourceId",
            metadata
          FROM audit_logs
          WHERE resource_id = $1
          ORDER BY action
        `,
        [created.body.id],
      );

    expect(
      auditRows.map((row) => row.action),
    ).toEqual([
      'RISK_ZONE_ACTIVATED',
      'RISK_ZONE_CREATED',
      'RISK_ZONE_DEACTIVATED',
      'RISK_ZONE_UPDATED',
    ]);

    for (const row of auditRows) {
      expect(row.actorUserId)
        .toBe(applicationUserId);

      expect(row.resourceType)
        .toBe('RISK_ZONE');

      expect(row.resourceId)
        .toBe(created.body.id);
    }

    const updateAudit =
      auditRows.find(
        (row) =>
          row.action ===
          'RISK_ZONE_UPDATED',
      );

    expect(updateAudit?.metadata)
      .toEqual({
        changedFields: [
          'severity',
        ],
      });
  });

  it('lets an operator retrieve an existing risk-zone detail', async () => {
    const created =
      await createZoneAsSupervisor();

    await dataSource.query(
      `
        UPDATE users
        SET role = $1
        WHERE id = $2
      `,
      [
        UserRole.SOC_OPERATOR,
        applicationUserId,
      ],
    );

    const response =
      await request(app.getHttpServer())
        .get(
          `/api/v1/soc/risk-zones/${created.body.id}`,
        )
        .set(authorizationHeader())
        .expect(200);

    expect(response.body.id)
      .toBe(created.body.id);
  });
});
