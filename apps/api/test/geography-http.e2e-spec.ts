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

const authUserId =
  '60000000-0000-4000-8000-000000000001';

const coverageRegionId =
  '60000000-0000-4000-8000-000000000002';

const validToken = 'valid-geography-token';

describe('Geography HTTP API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const identity: VerifiedAuthIdentity = {
    authUserId,
    email: 'geography-http@example.com',
    authenticationMethods: [],
  };

  const authProvider: AuthProvider = {
    verifyAccessToken: jest.fn(
      async (
        accessToken: string,
      ): Promise<VerifiedAuthIdentity> => {
        if (accessToken !== validToken) {
          throw new Error(
            'Unexpected token in geography HTTP test.',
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

    app = moduleFixture.createNestApplication();
    configureApplication(app);

    await app.init();

    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await dataSource.query(`
      TRUNCATE TABLE
        risk_zones,
        coverage_regions,
        account_deletion_requests,
        emergency_contacts,
        tourist_profiles,
        users
      CASCADE
    `);

    jest.clearAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  async function createApplicationUser(
    role: UserRole,
  ): Promise<void> {
    await dataSource.query(
      `
        INSERT INTO users (
          auth_user_id,
          role,
          status
        )
        VALUES ($1, $2, $3)
      `,
      [
        authUserId,
        role,
        UserStatus.ACTIVE,
      ],
    );
  }

  async function insertCoverageRegion(): Promise<void> {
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
          'Gangtok HTTP Test Coverage',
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
          '{"source":"synthetic-http-e2e"}'::jsonb,
          true
        )
      `,
      [coverageRegionId],
    );
  }

  function geographyRequest() {
    return request(app.getHttpServer())
      .post('/api/v1/geography/evaluate')
      .send({
        latitude: 27.325,
        longitude: 88.615,
        nearbyRadiusM: 5000,
        at: '2026-09-05T12:00:00.000Z',
      })
      .set(
        'Authorization',
        `Bearer ${validToken}`,
      );
  }

  it('allows a TOURIST to evaluate mapped geography', async () => {
    await createApplicationUser(UserRole.TOURIST);
    await insertCoverageRegion();

    const response =
      await geographyRequest().expect(200);

    expect(response.body).toMatchObject({
      point: {
        latitude: 27.325,
        longitude: 88.615,
      },
      coverage: {
        available: true,
      },
      nearbyZones: [],
    });

    expect(response.body.coverage.regions).toHaveLength(1);
    expect(response.body.coverage.regions[0]).toMatchObject({
      id: coverageRegionId,
      state: 'Sikkim',
      district: 'Gangtok',
    });
  });

  it('allows SOC operational roles to read geography', async () => {
    await createApplicationUser(
      UserRole.SOC_OPERATOR,
    );
    await insertCoverageRegion();

    await geographyRequest().expect(200);
  });

  it('denies a RESPONDER general geography access', async () => {
    await createApplicationUser(UserRole.RESPONDER);

    await geographyRequest().expect(403);
  });

  it('rejects malformed or unexpected request bodies', async () => {
    await createApplicationUser(UserRole.TOURIST);

    await request(app.getHttpServer())
      .post('/api/v1/geography/evaluate')
      .send({
        latitude: 91,
        longitude: 88.615,
        nearbyRadiusM: 5000,
      })
      .set(
        'Authorization',
        `Bearer ${validToken}`,
      )
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/geography/evaluate')
      .send({
        latitude: 27.325,
        longitude: 88.615,
        nearbyRadiusM: 5000,
        unexpected: 'value',
      })
      .set(
        'Authorization',
        `Bearer ${validToken}`,
      )
      .expect(400);
  });

  it('rejects impossible calendar timestamps', async () => {
    await createApplicationUser(UserRole.TOURIST);

    await request(app.getHttpServer())
      .post('/api/v1/geography/evaluate')
      .set(
        'Authorization',
        `Bearer ${validToken}`,
      )
      .send({
        latitude: 27.325,
        longitude: 88.615,
        nearbyRadiusM: 5000,
        at: '2026-02-31T00:00:00.000Z',
      })
      .expect(400);
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/geography/evaluate')
      .send({
        latitude: 27.325,
        longitude: 88.615,
        nearbyRadiusM: 5000,
      })
      .expect(401);
  });
});
