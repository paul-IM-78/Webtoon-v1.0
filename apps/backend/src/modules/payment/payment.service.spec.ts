import { createHmac } from 'node:crypto';
import { jest } from '@jest/globals';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { PaymentService } from './payment.service.js';

function stripeSignature(rawBody: Buffer, secret: string, timestamp = 1_700_000_000) {
  const digest = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody.toString('utf8')}`)
    .digest('hex');

  return `t=${timestamp},v1=${digest}`;
}

describe('PaymentService Stripe webhook handling', () => {
  const originalEnv = process.env;
  const prisma = {
    episode: {
      findUnique: jest.fn(),
    },
    payment: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    ktnTransaction: {
      create: jest.fn(),
    },
    opsSetting: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const exchangeRateService = {};
  const opsAuditService = {
    record: jest.fn(),
  };

  let service: PaymentService;

  beforeEach(() => {
    jest.resetAllMocks();
    process.env = { ...originalEnv, STRIPE_WEBHOOK_SECRET: 'whsec_test_secret' };
    prisma.opsSetting.findUnique.mockResolvedValue(null);
    service = new PaymentService(
      prisma as any,
      exchangeRateService as any,
      opsAuditService as any,
    );
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('accepts a signed checkout.session.completed event and completes the payment', async () => {
    const payload = {
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_123',
          metadata: { paymentId: 'payment_123' },
        },
      },
    };
    const rawBody = Buffer.from(JSON.stringify(payload));
    const existingPayment = {
      id: 'payment_123',
      externalTxId: 'cs_test_123',
      status: 'PENDING',
    };
    const completedPayment = { ...existingPayment, status: 'COMPLETED' };

    prisma.payment.findUnique.mockResolvedValue(existingPayment);
    prisma.payment.update.mockResolvedValue(completedPayment);

    await expect(
      service.handleStripeWebhook(
        payload,
        stripeSignature(rawBody, 'whsec_test_secret'),
        rawBody,
      ),
    ).resolves.toEqual(completedPayment);

    expect(prisma.payment.update).toHaveBeenCalledWith({
      where: { id: 'payment_123' },
      data: {
        status: 'COMPLETED',
        externalTxId: 'cs_test_123',
      },
    });
  });

  it('rejects a webhook with an invalid Stripe signature', async () => {
    const payload = {
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_123',
          metadata: { paymentId: 'payment_123' },
        },
      },
    };
    const rawBody = Buffer.from(JSON.stringify(payload));

    await expect(
      service.handleStripeWebhook(payload, 't=1700000000,v1=bad', rawBody),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(prisma.payment.update).not.toHaveBeenCalled();
  });

  it('requires a webhook secret in production', async () => {
    process.env = { ...originalEnv, NODE_ENV: 'production', STRIPE_WEBHOOK_SECRET: '' };
    service = new PaymentService(
      prisma as any,
      exchangeRateService as any,
      opsAuditService as any,
    );

    await expect(
      service.handleStripeWebhook(
        { type: 'checkout.session.completed', data: { object: { id: 'cs_test_123' } } },
        undefined,
        Buffer.from('{}'),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('returns an already completed external payment without mutating it', async () => {
    const completedPayment = {
      id: 'payment_completed',
      externalTxId: 'pix_payment_completed',
      method: 'CASH',
      status: 'COMPLETED',
    };
    prisma.payment.findFirst.mockResolvedValue(completedPayment);

    await expect(
      service.confirmExternalPayment({
        externalTxId: 'pix_payment_completed',
        status: 'COMPLETED',
      }),
    ).resolves.toEqual(completedPayment);

    expect(prisma.payment.update).not.toHaveBeenCalled();
  });

  it('handles duplicate completed Stripe webhook without updating payment again', async () => {
    const payload = {
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_completed_123',
          metadata: { paymentId: 'payment_completed' },
        },
      },
    };
    const rawBody = Buffer.from(JSON.stringify(payload));
    const completedPayment = {
      id: 'payment_completed',
      externalTxId: 'cs_completed_123',
      status: 'COMPLETED',
    };
    prisma.payment.findUnique.mockResolvedValue(completedPayment);

    await expect(
      service.handleStripeWebhook(
        payload,
        stripeSignature(rawBody, 'whsec_test_secret'),
        rawBody,
      ),
    ).resolves.toEqual(completedPayment);

    expect(prisma.payment.update).not.toHaveBeenCalled();
  });

  it('blocks duplicate completed episode purchase before creating a new payment', async () => {
    prisma.episode.findUnique.mockResolvedValue({
      id: 'episode_paid',
      title: 'Paid episode',
      accessType: 'PAID',
      priceKtn: 5,
      priceFiat: 1.99,
      series: { title: 'Series' },
    });
    prisma.user.findUnique.mockResolvedValue({
      id: 'user_1',
      ktnBalance: { lessThan: jest.fn().mockReturnValue(false) },
    });
    prisma.payment.findFirst.mockResolvedValue({
      id: 'payment_existing',
      status: 'COMPLETED',
    });

    await expect(
      service.purchaseEpisode('user_1', 'episode_paid', 'KTN'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.payment.create).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.ktnTransaction.create).not.toHaveBeenCalled();
  });
});
