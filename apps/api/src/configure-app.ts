import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExceptionFilter } from './common/http/api-exception.filter';
import { requestContextMiddleware } from './common/http/request-context.middleware';
import { requestLoggingMiddleware } from './common/http/request-logging.middleware';

export function configureApplication(app: INestApplication): void {
  const configService = app.get(ConfigService);
  const webOrigin = configService.getOrThrow<string>('WEB_ORIGIN');

  app.enableCors({
    origin: webOrigin,
    methods: [
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ],
    allowedHeaders: [
      'Authorization',
      'Content-Type',
      'X-Request-Id',
    ],
    exposedHeaders: ['X-Request-Id'],
    credentials: false,
    maxAge: 600,
  });

  app.use(requestContextMiddleware, requestLoggingMiddleware);
  app.useGlobalFilters(new ApiExceptionFilter());
}
