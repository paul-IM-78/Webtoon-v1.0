import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { RequestWithId } from '../observability/request-context.middleware.js';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId & Request>();
    const requestId = request.requestId ?? request.header('x-request-id');

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorResponse: Record<string, unknown> = {
      success: false,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'object') {
        errorResponse = {
          success: false,
          ...(exceptionResponse as Record<string, unknown>),
        };
      } else {
        errorResponse = {
          success: false,
          error: exception.name,
          message: exceptionResponse,
        };
      }
    } else if (exception instanceof Error) {
      this.logger.error(
        JSON.stringify({
          event: 'unhandled_exception',
          requestId,
          method: request.method,
          path: request.originalUrl,
          message: exception.message,
        }),
        exception.stack,
      );
      errorResponse = {
        success: false,
        error: 'INTERNAL_SERVER_ERROR',
        message:
          process.env.NODE_ENV === 'development'
            ? exception.message
            : 'An unexpected error occurred',
      };
    }

    errorResponse.statusCode = status;
    errorResponse.timestamp = new Date().toISOString();
    errorResponse.requestId = requestId;

    response.status(status).json(errorResponse);
  }
}
