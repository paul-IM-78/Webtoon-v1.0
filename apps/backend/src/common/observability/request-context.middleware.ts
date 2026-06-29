import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { Logger } from '@nestjs/common';
import { recordHttpRequest } from './metrics.registry.js';

export const REQUEST_ID_HEADER = 'x-request-id';

export type RequestWithId = Request & {
  requestId?: string;
};

const logger = new Logger('HttpRequest');

export function requestContextMiddleware(
  req: RequestWithId,
  res: Response,
  next: NextFunction,
): void {
  const incomingRequestId = req.header(REQUEST_ID_HEADER);
  const requestId =
    incomingRequestId && incomingRequestId.trim().length > 0
      ? incomingRequestId.trim()
      : randomUUID();
  const startedAt = Date.now();

  req.requestId = requestId;
  res.setHeader(REQUEST_ID_HEADER, requestId);

  res.on('finish', () => {
    const durationMs = Date.now() - startedAt;
    const logPayload = {
      event: 'http_request_completed',
      requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
      userAgent: req.header('user-agent') ?? null,
    };
    const message = JSON.stringify(logPayload);
    recordHttpRequest({
      method: req.method,
      route: req.route?.path ? String(req.route.path) : req.path,
      statusCode: res.statusCode,
      durationMs,
    });

    if (res.statusCode >= 500) {
      logger.error(message);
    } else if (res.statusCode >= 400) {
      logger.warn(message);
    } else {
      logger.log(message);
    }
  });

  next();
}
