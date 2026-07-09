import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import express from 'express';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { AppModule } from './app.module.js';
import { requestContextMiddleware } from './common/observability/request-context.middleware.js';

/**
 * Bootstrap the NestJS application.
 *
 * Configuration:
 *   - ValidationPipe: Validates all incoming DTOs via class-validator
 *   - CORS: Enabled for frontend integration
 *   - Port: Configurable via PORT env var (default: 3000)
 */
async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule, {
    logger: ['log', 'error', 'warn', 'debug', 'verbose'],
    rawBody: true,
  });

  // Global prefix for all routes
  app.setGlobalPrefix('api/v1');
  app.use(requestContextMiddleware);

  const uploadsRoot = resolve(process.cwd(), process.env.UPLOADS_DIR ?? 'uploads');
  mkdirSync(uploadsRoot, { recursive: true });
  app.use('/uploads', express.static(uploadsRoot));

  // Enable CORS
  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });

  // Global validation pipe validates DTOs using class-validator decorators.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Strip properties not in DTO
      forbidNonWhitelisted: true, // Throw if unknown properties are sent
      transform: true, // Auto-transform payloads to DTO instances
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  logger.log(`==============================================`);
  logger.log(`  K-TOON API Server`);
  logger.log(`  Environment: ${process.env.NODE_ENV ?? 'development'}`);
  logger.log(`  Listening on: http://0.0.0.0:${port}`);
  logger.log(`  API Base:     http://0.0.0.0:${port}/api/v1`);
  logger.log(`  Uploads:      ${uploadsRoot}`);
  logger.log(`==============================================`);
}

void bootstrap();
