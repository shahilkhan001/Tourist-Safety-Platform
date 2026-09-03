import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { RequestWithId } from './request-context';

interface ApiErrorResponse {
  statusCode: number;
  code: string;
  message: string | string[];
  path: string;
  requestId: string;
  timestamp: string;
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const requestId =
      (request as Partial<RequestWithId>).requestId ?? 'unknown';

    const body: ApiErrorResponse = {
      statusCode,
      code: HttpStatus[statusCode] ?? 'ERROR',
      message: this.getClientMessage(exception),
      path: request.path,
      requestId,
      timestamp: new Date().toISOString(),
    };

    const logEntry = JSON.stringify({
      event: 'http_exception',
      requestId,
      method: request.method,
      path: request.path,
      statusCode,
      exceptionType:
        exception instanceof Error ? exception.name : 'UnknownException',
    });

    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        logEntry,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(logEntry);
    }

    response.status(statusCode).json(body);
  }

  private getClientMessage(exception: unknown): string | string[] {
    if (!(exception instanceof HttpException)) {
      return 'Internal server error';
    }

    const response = exception.getResponse();

    if (typeof response === 'string') {
      return response;
    }

    if (typeof response === 'object' && response !== null) {
      const message = (response as Record<string, unknown>).message;

      if (typeof message === 'string') {
        return message;
      }

      if (
        Array.isArray(message) &&
        message.every((item) => typeof item === 'string')
      ) {
        return message;
      }
    }

    return exception.message;
  }
}
