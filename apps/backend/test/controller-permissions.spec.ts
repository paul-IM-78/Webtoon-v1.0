import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { jest } from '@jest/globals';
import type { Role } from '@prisma/client';
import request from 'supertest';
import { AuthModule } from '../src/common/auth/auth.module.js';
import { AuthTokenService } from '../src/common/auth/auth-token.service.js';
import { PaymentController } from '../src/modules/payment/payment.controller.js';
import { PaymentService } from '../src/modules/payment/payment.service.js';
import { SchedulerController } from '../src/modules/scheduler/scheduler.controller.js';
import { TransactionSchedulerService } from '../src/modules/scheduler/transaction-scheduler.service.js';
import { SettlementController } from '../src/modules/settlement/settlement.controller.js';
import { SettlementService } from '../src/modules/settlement/settlement.service.js';
import { SignatureService } from '../src/modules/signature/signature.service.js';
import { TransactionController } from '../src/modules/transaction/transaction.controller.js';
import { TransactionManagerService } from '../src/modules/transaction/transaction-manager.service.js';
import { TransactionProducerService } from '../src/modules/queue/transaction-producer.service.js';
import { OpsAuditService } from '../src/modules/ops/ops-audit.service.js';
import { PrismaService } from '../src/modules/prisma/prisma.service.js';

describe('Controller permission matrix', () => {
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

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AuthModule],
      controllers: [
        TransactionController,
        PaymentController,
        SchedulerController,
        SettlementController,
      ],
      providers: [
        {
          provide: TransactionManagerService,
          useValue: {
            getStats: jest.fn().mockResolvedValue({ total: 0 }),
          },
        },
        {
          provide: TransactionProducerService,
          useValue: {
            getQueueStats: jest.fn().mockResolvedValue({ waiting: 0 }),
          },
        },
        {
          provide: PaymentService,
          useValue: {
            getPaymentStats: jest.fn().mockResolvedValue({ total: 0 }),
          },
        },
        {
          provide: TransactionSchedulerService,
          useValue: {
            getRecentRuns: jest.fn().mockReturnValue([]),
            triggerManualScan: jest.fn().mockResolvedValue({
              processing: { scanned: 0, recovered: 0 },
              retrying: { scanned: 0, recovered: 0 },
            }),
            scanWithCustomThreshold: jest.fn().mockResolvedValue({
              scanned: 0,
              recovered: 0,
              transactions: [],
            }),
          },
        },
        {
          provide: SettlementService,
          useValue: {
            getSettlementStats: jest.fn().mockResolvedValue({
              totalSettlements: 0,
              pendingSettlements: 0,
            }),
          },
        },
        {
          provide: SignatureService,
          useValue: {
            verify: jest.fn().mockReturnValue(true),
          },
        },
        {
          provide: OpsAuditService,
          useValue: {
            record: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: PrismaService,
          useValue: {},
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    authTokenService = app.get(AuthTokenService);
  });

  afterAll(async () => {
    await app?.close();
  });

  async function expectSuperAdminOnly(path: string) {
    await request(app.getHttpServer()).get(path).expect(401);

    for (const role of ['USER', 'ARTIST', 'AGENCY_ADMIN'] as Role[]) {
      await request(app.getHttpServer())
        .get(path)
        .set('Authorization', tokenFor(role))
        .expect(403);
    }

    await request(app.getHttpServer())
      .get(path)
      .set('Authorization', tokenFor('SUPER_ADMIN'))
      .expect(200);
  }

  it('/transactions/stats allows only SUPER_ADMIN', async () => {
    await expectSuperAdminOnly('/api/v1/transactions/stats');
  });

  it('/payments/stats allows only SUPER_ADMIN', async () => {
    await expectSuperAdminOnly('/api/v1/payments/stats');
  });

  it('/scheduler/watchdog/status allows only SUPER_ADMIN', async () => {
    await expectSuperAdminOnly('/api/v1/scheduler/watchdog/status');
  });

  it('/settlements/stats allows only AGENCY_ADMIN and SUPER_ADMIN', async () => {
    await request(app.getHttpServer()).get('/api/v1/settlements/stats').expect(401);

    for (const role of ['USER', 'ARTIST'] as Role[]) {
      await request(app.getHttpServer())
        .get('/api/v1/settlements/stats')
        .set('Authorization', tokenFor(role))
        .expect(403);
    }

    for (const role of ['AGENCY_ADMIN', 'SUPER_ADMIN'] as Role[]) {
      await request(app.getHttpServer())
        .get('/api/v1/settlements/stats')
        .set('Authorization', tokenFor(role))
        .expect(200);
    }
  });
});
