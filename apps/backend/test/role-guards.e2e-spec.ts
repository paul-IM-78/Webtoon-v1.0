import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { Role } from '@prisma/client';
import request from 'supertest';
import { AuthGuard } from '../src/common/auth/auth.guard.js';
import { AuthModule } from '../src/common/auth/auth.module.js';
import { AuthTokenService } from '../src/common/auth/auth-token.service.js';
import { Roles } from '../src/common/auth/roles.decorator.js';
import { RolesGuard } from '../src/common/auth/roles.guard.js';

@Controller('guard-test')
@UseGuards(AuthGuard, RolesGuard)
class GuardTestController {
  @Get('settlement')
  @Roles('AGENCY_ADMIN', 'SUPER_ADMIN')
  settlement() {
    return { success: true, data: 'settlement' };
  }

  @Get('ops')
  @Roles('SUPER_ADMIN')
  ops() {
    return { success: true, data: 'ops' };
  }

  @Get('artist')
  @Roles('ARTIST')
  artist() {
    return { success: true, data: 'artist' };
  }
}

describe('Role guards (e2e)', () => {
  let app: INestApplication;
  let authTokenService: AuthTokenService;

  const tokenFor = (role: Role) => {
    const auth = authTokenService.issue({
      id: `test-${role.toLowerCase()}`,
      email: `${role.toLowerCase()}@ktoon.test`,
      nickname: role,
      role,
      walletAddress: null,
    });

    return `${auth.tokenType} ${auth.accessToken}`;
  };

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AuthModule],
      controllers: [GuardTestController],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    authTokenService = app.get(AuthTokenService);
  });

  afterEach(async () => {
    await app.close();
  });

  it('requires authentication before role checks', () => {
    return request(app.getHttpServer())
      .get('/api/v1/guard-test/settlement')
      .expect(401);
  });

  it('allows only agency admin and super admin settlement access', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/guard-test/settlement')
      .set('Authorization', tokenFor('USER'))
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/guard-test/settlement')
      .set('Authorization', tokenFor('ARTIST'))
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/guard-test/settlement')
      .set('Authorization', tokenFor('AGENCY_ADMIN'))
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/guard-test/settlement')
      .set('Authorization', tokenFor('SUPER_ADMIN'))
      .expect(200);
  });

  it('allows only super admin operational access', async () => {
    for (const role of ['USER', 'ARTIST', 'AGENCY_ADMIN'] as Role[]) {
      await request(app.getHttpServer())
        .get('/api/v1/guard-test/ops')
        .set('Authorization', tokenFor(role))
        .expect(403);
    }

    await request(app.getHttpServer())
      .get('/api/v1/guard-test/ops')
      .set('Authorization', tokenFor('SUPER_ADMIN'))
      .expect(200);
  });

  it('allows only artist dashboard access', async () => {
    for (const role of ['USER', 'AGENCY_ADMIN', 'SUPER_ADMIN'] as Role[]) {
      await request(app.getHttpServer())
        .get('/api/v1/guard-test/artist')
        .set('Authorization', tokenFor(role))
        .expect(403);
    }

    await request(app.getHttpServer())
      .get('/api/v1/guard-test/artist')
      .set('Authorization', tokenFor('ARTIST'))
      .expect(200);
  });
});
