import {
  Controller,
  Get,
  INestApplication,
  Module,
  UseGuards,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { UserRole, UserStatus } from '../src/accounts/account.enums';
import { AccountsModule } from '../src/accounts/accounts.module';
import { ApplicationRoleGuard } from '../src/accounts/application-role.guard';
import { ApplicationUserGuard } from '../src/accounts/application-user.guard';
import { RequireRoles } from '../src/accounts/require-roles.decorator';
import type {
  AuthProvider,
  VerifiedAuthIdentity,
} from '../src/auth/auth-provider';
import { AUTH_PROVIDER } from '../src/auth/auth.constants';
import { AuthModule } from '../src/auth/auth.module';
import { ProviderAuthGuard } from '../src/auth/provider-auth.guard';
import { AppModule } from '../src/app.module';
import { configureApplication } from '../src/configure-app';

const authUserId = '22222222-2222-4222-8222-222222222222';

const validToken = 'valid-authorization-token';

@Controller('__test/soc')
class TestSocController {
  @Get()
  @UseGuards(ProviderAuthGuard, ApplicationUserGuard, ApplicationRoleGuard)
  @RequireRoles(UserRole.SOC_OPERATOR, UserRole.SOC_SUPERVISOR)
  getSocOnlyResource(): {
    status: string;
  } {
    return {
      status: 'authorized',
    };
  }
}

@Module({
  imports: [AuthModule, AccountsModule],
  controllers: [TestSocController],
})
class TestAuthorizationModule {}

describe('Application authorization (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const identity: VerifiedAuthIdentity = {
    authUserId,
    email: 'authorization-test@example.com',
    authenticationMethods: [],
  };

  const authProvider: AuthProvider = {
    verifyAccessToken: jest.fn(
      async (accessToken: string): Promise<VerifiedAuthIdentity> => {
        if (accessToken !== validToken) {
          throw new Error('Unexpected token in authorization test.');
        }

        return identity;
      },
    ),
    deleteAuthUser: jest.fn(),
  };

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, TestAuthorizationModule],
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

  async function createApplicationUser(role: UserRole): Promise<void> {
    await dataSource.query(
      `
        INSERT INTO users (
          auth_user_id,
          role,
          status
        )
        VALUES ($1, $2, $3)
      `,
      [authUserId, role, UserStatus.ACTIVE],
    );
  }

  function requestSocResource() {
    return request(app.getHttpServer())
      .get('/__test/soc')
      .set('Authorization', `Bearer ${validToken}`);
  }

  it('denies a TOURIST access to an SOC-only operation', async () => {
    await createApplicationUser(UserRole.TOURIST);

    await requestSocResource().expect(403);
  });

  it('denies a RESPONDER access to an SOC-only operation', async () => {
    await createApplicationUser(UserRole.RESPONDER);

    await requestSocResource().expect(403);
  });

  it('allows an SOC_OPERATOR to access an SOC-only operation', async () => {
    await createApplicationUser(UserRole.SOC_OPERATOR);

    const response = await requestSocResource().expect(200);

    expect(response.body).toEqual({
      status: 'authorized',
    });
  });

  it('allows an SOC_SUPERVISOR to access an SOC-only operation', async () => {
    await createApplicationUser(UserRole.SOC_SUPERVISOR);

    const response = await requestSocResource().expect(200);

    expect(response.body).toEqual({
      status: 'authorized',
    });
  });
});
