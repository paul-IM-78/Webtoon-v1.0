import { createHmac } from 'node:crypto';
import { jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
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
    payment: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    opsSetting: {
      findUnique: jest.fn(),
    },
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
});
