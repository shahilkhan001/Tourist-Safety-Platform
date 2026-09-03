import type { INestApplication } from '@nestjs/common';
import { ApiExceptionFilter } from './common/http/api-exception.filter';
import { requestContextMiddleware } from './common/http/request-context.middleware';
import { requestLoggingMiddleware } from './common/http/request-logging.middleware';

export function configureApplication(app: INestApplication): void {
  app.use(requestContextMiddleware, requestLoggingMiddleware);
  app.useGlobalFilters(new ApiExceptionFilter());
}
