import {
  INestApplication,
} from '@nestjs/common';
import {
  Test,
  TestingModule,
} from '@nestjs/testing';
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
import { AppModule } from '../src/app.module';
import { configureApplication } from '../src/configure-app';

const touristA: VerifiedAuthIdentity = {
  authUserId:
    '33333333-3333-4333-8333-333333333333',
  email: 'tourist-a@example.com',
  authenticationMethods: [],
};

const touristB: VerifiedAuthIdentity = {
  authUserId:
    '44444444-4444-4444-8444-444444444444',
  email: 'tourist-b@example.com',
  authenticationMethods: [],
};

const touristAToken = 'tourist-a-token';
const touristBToken = 'tourist-b-token';

describe('Tourist profile and emergency contacts (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const authProvider: AuthProvider = {
    verifyAccessToken: jest.fn(
      async (
        accessToken: string,
      ): Promise<VerifiedAuthIdentity> => {
        if (accessToken === touristAToken) {
          return touristA;
        }

        if (accessToken === touristBToken) {
          return touristB;
        }

        throw new AuthProviderError(
          AuthProviderErrorCode.TOKEN_VERIFICATION_FAILED,
        );
      },
    ),
    deleteAuthUser: jest.fn(),
  };

  beforeEach(async () => {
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

  async function bootstrap(
    token: string,
  ): Promise<void> {
    await request(app.getHttpServer())
      .post('/api/v1/auth/bootstrap')
      .set(
        'Authorization',
        `Bearer ${token}`,
      )
      .expect(200);
  }

  it('updates the authenticated tourist profile', async () => {
    await bootstrap(touristAToken);

    const response = await request(
      app.getHttpServer(),
    )
      .patch('/api/v1/me/profile')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        fullName: 'Tourist A',
      })
      .expect(200);

    expect(response.body).toEqual({
      fullName: 'Tourist A',
    });

    const meResponse = await request(
      app.getHttpServer(),
    )
      .get('/api/v1/me')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .expect(200);

    expect(meResponse.body.profile).toEqual({
      fullName: 'Tourist A',
    });
  });

  it('creates and lists only the authenticated tourist emergency contacts', async () => {
    await bootstrap(touristAToken);
    await bootstrap(touristBToken);

    const created = await request(
      app.getHttpServer(),
    )
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Emergency Contact A',
        relationship: 'Family',
        phoneNumber: '+919876543210',
        email: 'contact-a@example.com',
      })
      .expect(201);

    expect(created.body).toMatchObject({
      id: expect.any(String),
      name: 'Emergency Contact A',
      relationship: 'Family',
      phoneNumber: '+919876543210',
      email: 'contact-a@example.com',
    });

    const touristAContacts = await request(
      app.getHttpServer(),
    )
      .get('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .expect(200);

    expect(touristAContacts.body).toEqual([
      created.body,
    ]);

    const touristBContacts = await request(
      app.getHttpServer(),
    )
      .get('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristBToken}`,
      )
      .expect(200);

    expect(touristBContacts.body).toEqual([]);
  });

  it('rejects malformed profile and emergency-contact input', async () => {
    await bootstrap(touristAToken);

    await request(app.getHttpServer())
      .patch('/api/v1/me/profile')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        fullName: '',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: '',
        phoneNumber: '',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Local Number Contact',
        phoneNumber: '9876543210',
      })
      .expect(400);

    /*
     * E.164-looking input is not enough. Emergency
     * Contacts accept mobile numbers only.
     */
    await request(app.getHttpServer())
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Too Long Mobile Contact',
        phoneNumber: '+919565720347999',
      })
      .expect(400);

    /*
     * This is a structurally valid UK fixed-line
     * number under general phone metadata, but it
     * must not pass the mobile-only contact rule.
     */
    await request(app.getHttpServer())
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Landline Contact',
        phoneNumber: '+442079460018',
      })
      .expect(400);
  });

  it('prevents IDOR updates and deletes against another tourist contact', async () => {
    await bootstrap(touristAToken);
    await bootstrap(touristBToken);

    const created = await request(
      app.getHttpServer(),
    )
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Tourist A Contact',
        phoneNumber: '+919999999999',
      })
      .expect(201);

    const contactId = created.body.id;

    await request(app.getHttpServer())
      .patch(
        `/api/v1/me/emergency-contacts/${contactId}`,
      )
      .set(
        'Authorization',
        `Bearer ${touristBToken}`,
      )
      .send({
        name: 'Unauthorized Change',
      })
      .expect(404);

    await request(app.getHttpServer())
      .delete(
        `/api/v1/me/emergency-contacts/${contactId}`,
      )
      .set(
        'Authorization',
        `Bearer ${touristBToken}`,
      )
      .expect(404);

    const ownerContacts = await request(
      app.getHttpServer(),
    )
      .get('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .expect(200);

    expect(ownerContacts.body).toHaveLength(1);
    expect(ownerContacts.body[0]).toMatchObject({
      id: contactId,
      name: 'Tourist A Contact',
      phoneNumber: '+919999999999',
    });
  });

  it('persists emergency-contact priority order and appends new contacts after it', async () => {
    await bootstrap(touristAToken);

    const first = await request(
      app.getHttpServer(),
    )
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'First Contact',
        phoneNumber: '+919111111111',
      })
      .expect(201);

    const second = await request(
      app.getHttpServer(),
    )
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Second Contact',
        phoneNumber: '+919222222222',
      })
      .expect(201);

    const third = await request(
      app.getHttpServer(),
    )
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Third Contact',
        phoneNumber: '+919333333333',
      })
      .expect(201);

    expect([
      first.body.sortOrder,
      second.body.sortOrder,
      third.body.sortOrder,
    ]).toEqual([
      0,
      1,
      2,
    ]);

    const reordered = await request(
      app.getHttpServer(),
    )
      .put('/api/v1/me/emergency-contacts/order')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        contactIds: [
          third.body.id,
          first.body.id,
          second.body.id,
        ],
      })
      .expect(200);

    expect(
      reordered.body.map(
        (contact: {
          id: string;
        }) => contact.id,
      ),
    ).toEqual([
      third.body.id,
      first.body.id,
      second.body.id,
    ]);

    expect(
      reordered.body.map(
        (contact: {
          sortOrder: number;
        }) => contact.sortOrder,
      ),
    ).toEqual([
      0,
      1,
      2,
    ]);

    const persisted = await request(
      app.getHttpServer(),
    )
      .get('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .expect(200);

    expect(
      persisted.body.map(
        (contact: {
          id: string;
        }) => contact.id,
      ),
    ).toEqual([
      third.body.id,
      first.body.id,
      second.body.id,
    ]);

    expect(
      persisted.body.map(
        (contact: {
          sortOrder: number;
        }) => contact.sortOrder,
      ),
    ).toEqual([
      0,
      1,
      2,
    ]);

    const fourth = await request(
      app.getHttpServer(),
    )
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Fourth Contact',
        phoneNumber: '+919444444444',
      })
      .expect(201);

    expect(fourth.body.sortOrder).toBe(3);

    const afterAppend = await request(
      app.getHttpServer(),
    )
      .get('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .expect(200);

    expect(
      afterAppend.body.map(
        (contact: {
          id: string;
        }) => contact.id,
      ),
    ).toEqual([
      third.body.id,
      first.body.id,
      second.body.id,
      fourth.body.id,
    ]);

    expect(
      afterAppend.body.map(
        (contact: {
          sortOrder: number;
        }) => contact.sortOrder,
      ),
    ).toEqual([
      0,
      1,
      2,
      3,
    ]);
  });

  it('rejects incomplete, duplicate, and foreign emergency-contact orders without changing the saved order', async () => {
    await bootstrap(touristAToken);
    await bootstrap(touristBToken);

    const first = await request(
      app.getHttpServer(),
    )
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Tourist A First',
        phoneNumber: '+919555555555',
      })
      .expect(201);

    const second = await request(
      app.getHttpServer(),
    )
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Tourist A Second',
        phoneNumber: '+919666666666',
      })
      .expect(201);

    const touristBContact = await request(
      app.getHttpServer(),
    )
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristBToken}`,
      )
      .send({
        name: 'Tourist B Contact',
        phoneNumber: '+919777777777',
      })
      .expect(201);

    await request(app.getHttpServer())
      .put('/api/v1/me/emergency-contacts/order')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        contactIds: [
          first.body.id,
        ],
      })
      .expect(400);

    await request(app.getHttpServer())
      .put('/api/v1/me/emergency-contacts/order')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        contactIds: [
          first.body.id,
          first.body.id,
        ],
      })
      .expect(400);

    await request(app.getHttpServer())
      .put('/api/v1/me/emergency-contacts/order')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        contactIds: [
          first.body.id,
          touristBContact.body.id,
        ],
      })
      .expect(400);

    await request(app.getHttpServer())
      .put('/api/v1/me/emergency-contacts/order')
      .set(
        'Authorization',
        `Bearer ${touristBToken}`,
      )
      .send({
        contactIds: [
          first.body.id,
        ],
      })
      .expect(400);

    const ownerContacts = await request(
      app.getHttpServer(),
    )
      .get('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .expect(200);

    expect(
      ownerContacts.body.map(
        (contact: {
          id: string;
        }) => contact.id,
      ),
    ).toEqual([
      first.body.id,
      second.body.id,
    ]);

    expect(
      ownerContacts.body.map(
        (contact: {
          sortOrder: number;
        }) => contact.sortOrder,
      ),
    ).toEqual([
      0,
      1,
    ]);
  });

  it('allows the owner to update and delete an emergency contact', async () => {
    await bootstrap(touristAToken);

    const created = await request(
      app.getHttpServer(),
    )
      .post('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Original Contact',
        phoneNumber: '+918888888888',
      })
      .expect(201);

    const contactId = created.body.id;

    const updated = await request(
      app.getHttpServer(),
    )
      .patch(
        `/api/v1/me/emergency-contacts/${contactId}`,
      )
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .send({
        name: 'Updated Contact',
        relationship: 'Friend',
      })
      .expect(200);

    expect(updated.body).toMatchObject({
      id: contactId,
      name: 'Updated Contact',
      relationship: 'Friend',
      phoneNumber: '+918888888888',
    });

    await request(app.getHttpServer())
      .delete(
        `/api/v1/me/emergency-contacts/${contactId}`,
      )
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .expect(204);

    const contacts = await request(
      app.getHttpServer(),
    )
      .get('/api/v1/me/emergency-contacts')
      .set(
        'Authorization',
        `Bearer ${touristAToken}`,
      )
      .expect(200);

    expect(contacts.body).toEqual([]);
  });
});
