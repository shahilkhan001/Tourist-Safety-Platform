import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import {
  AuthProviderError,
  AuthProviderErrorCode,
  type AuthProvider,
  type VerifiedAuthIdentity,
} from '../src/auth/auth-provider';
import { AUTH_PROVIDER } from '../src/auth/auth.constants';
import { UserRole, UserStatus } from '../src/accounts/account.enums';
import { AppModule } from '../src/app.module';
import { configureApplication } from '../src/configure-app';

const touristAuthUserId = '11111111-1111-4111-8111-111111111111';

const validToken = 'valid-tourist-token';

describe('Accounts (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  let identity: VerifiedAuthIdentity;

  const authProvider: AuthProvider = {
    verifyAccessToken: jest.fn(
      async (accessToken: string): Promise<VerifiedAuthIdentity> => {
        if (accessToken !== validToken) {
          throw new AuthProviderError(
            AuthProviderErrorCode.TOKEN_VERIFICATION_FAILED,
          );
        }

        return identity;
      },
    ),
    deleteAuthUser: jest.fn(),
  };

  beforeEach(async () => {
    identity = {
      authUserId: touristAuthUserId,
      email: 'tourist@example.com',
      authenticationMethods: [],
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_PROVIDER)
      .useValue(authProvider)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApplication(app);
    await app.init();

    dataSource = app.get(DataSource);

    await dataSource.query(`
      TRUNCATE TABLE
        account_deletion_requests,
        emergency_contacts,
        tourist_profiles,
        users
      CASCADE
    `);

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  it('rejects bootstrap without a Bearer token', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/bootstrap')
      .expect(401);
  });

  it('rejects bootstrap with an invalid access token', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/bootstrap')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  it('creates only a TOURIST account and is idempotent', async () => {
    const firstResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/bootstrap')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        role: UserRole.SOC_SUPERVISOR,
      })
      .expect(200);

    expect(firstResponse.body).toEqual({
      user: {
        id: expect.any(String),
        email: 'tourist@example.com',
        role: UserRole.TOURIST,
        status: UserStatus.ACTIVE,
      },
      profile: {
        fullName: null,
      },
    });

    const secondResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/bootstrap')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        role: UserRole.SOC_OPERATOR,
      })
      .expect(200);

    expect(secondResponse.body).toEqual(firstResponse.body);

    const rows = await dataSource.query<
      Array<{
        users_count: number;
        profiles_count: number;
      }>
    >(`
      SELECT
        (SELECT count(*)::int FROM users)
          AS users_count,
        (SELECT count(*)::int FROM tourist_profiles)
          AS profiles_count
    `);

    expect(rows).toEqual([
      {
        users_count: 1,
        profiles_count: 1,
      },
    ]);
  });

  it('requires application provisioning before /me is accessible', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/auth/bootstrap')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(200);

    const response = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      user: {
        email: 'tourist@example.com',
        role: UserRole.TOURIST,
        status: UserStatus.ACTIVE,
      },
      profile: {
        fullName: null,
      },
    });
  });

  it('does not allow public bootstrap to alter a privileged account', async () => {
    await dataSource.query(
      `
        INSERT INTO users (
          auth_user_id,
          role,
          status
        )
        VALUES ($1, $2, $3)
      `,
      [touristAuthUserId, UserRole.SOC_OPERATOR, UserStatus.ACTIVE],
    );

    await request(app.getHttpServer())
      .post('/api/v1/auth/bootstrap')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        role: UserRole.TOURIST,
      })
      .expect(403);

    const rows = await dataSource.query<Array<{ role: UserRole }>>(
      `
        SELECT role
        FROM users
        WHERE auth_user_id = $1
      `,
      [touristAuthUserId],
    );

    expect(rows).toEqual([
      {
        role: UserRole.SOC_OPERATOR,
      },
    ]);
  });

  it('blocks a deleted application account even while its provider token is still accepted', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/bootstrap')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(200);

    await dataSource.query(
      `
        UPDATE users
        SET
          status = $2,
          deleted_at = now()
        WHERE auth_user_id = $1
      `,
      [touristAuthUserId, UserStatus.DELETED],
    );

    await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/auth/bootstrap')
      .set('Authorization', `Bearer ${validToken}`)
      .expect(403);
  });
});
