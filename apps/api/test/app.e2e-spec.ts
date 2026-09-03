import {
  Controller,
  Get,
  INestApplication,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configureApplication } from './../src/configure-app';

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function expectRequestId(response: Response): void {
  expect(response.headers['x-request-id']).toEqual(expect.any(String));
  expect(response.headers['x-request-id']).toMatch(UUID_V4_PATTERN);
}

@Controller('__test/error')
class TestErrorController {
  @Get()
  throwUnexpectedError(): never {
    throw new Error('sensitive internal failure');
  }
}

describe('Application (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestErrorController],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApplication(app);
    await app.init();
  });

  it('/ (GET)', async () => {
    const response = await request(app.getHttpServer()).get('/').expect(200);

    expect(response.text).toBe('Hello World!');
    expectRequestId(response);
  });

  it('/health (GET)', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(response.body).toEqual({
      status: 'ok',
      service: 'tourist-safety-api',
      timestamp: expect.any(String),
      uptimeSeconds: expect.any(Number),
    });

    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
    expect(response.body.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expectRequestId(response);
  });

  it('/health/ready (GET)', async () => {
    const response = await request(app.getHttpServer())
      .get('/health/ready')
      .expect(200);

    expect(response.body).toEqual({
      status: 'ok',
      service: 'tourist-safety-api',
      database: 'up',
      timestamp: expect.any(String),
    });

    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
    expectRequestId(response);
  });

  it('generates a new request ID for each request', async () => {
    const firstResponse = await request(app.getHttpServer()).get('/').expect(200);
    const secondResponse = await request(app.getHttpServer())
      .get('/')
      .expect(200);

    expectRequestId(firstResponse);
    expectRequestId(secondResponse);
    expect(firstResponse.headers['x-request-id']).not.toBe(
      secondResponse.headers['x-request-id'],
    );
  });

  it('returns a structured 404 response tied to the request ID', async () => {
    const response = await request(app.getHttpServer())
      .get('/does-not-exist')
      .expect(404);

    expectRequestId(response);

    expect(response.body).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Cannot GET /does-not-exist',
      path: '/does-not-exist',
      requestId: response.headers['x-request-id'],
      timestamp: expect.any(String),
    });

    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
  });

  it('does not expose unexpected internal exception details', async () => {
    const response = await request(app.getHttpServer())
      .get('/__test/error')
      .expect(500);

    expectRequestId(response);

    expect(response.body).toEqual({
      statusCode: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
      path: '/__test/error',
      requestId: response.headers['x-request-id'],
      timestamp: expect.any(String),
    });

    expect(JSON.stringify(response.body)).not.toContain(
      'sensitive internal failure',
    );
    expect(response.body).not.toHaveProperty('stack');
  });

  afterEach(async () => {
    await app.close();
  });
});
