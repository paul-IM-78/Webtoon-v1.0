import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type {
  KtnTransaction,
  Payment,
  PaymentMethod as PrismaPaymentMethod,
  PaymentStatus,
} from '@prisma/client';
import { Prisma } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { ExchangeRateService } from '../exchange-rate/exchange-rate.service.js';
import { incrementCounter } from '../../common/observability/metrics.registry.js';
import { OpsAuditService } from '../ops/ops-audit.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import type { OpsAlertSeverity, OpsAlertStatus } from '@prisma/client';

interface PurchaseResult {
  payment: Payment;
  ktnTransaction: KtnTransaction | null;
  checkoutUrl: string | null;
  clientSecret: string | null;
  pix: {
    key: string;
    receiverName: string | null;
    reference: string;
  } | null;
}

interface ExternalPaymentConfirmation {
  externalTxId: string;
  status: Extract<PaymentStatus, 'COMPLETED' | 'FAILED'>;
  pixEndToEndId?: string;
}

interface RefundRequest {
  reason?: string;
  externalRefundId?: string;
}

interface RefundResult {
  payment: Payment;
  ktnTransaction: KtnTransaction | null;
  externalRefundId: string | null;
}

interface StripeCheckoutSession {
  id: string;
  url?: string;
  payment_intent?: string;
  metadata?: Record<string, string>;
}

interface StripePaymentIntent {
  id: string;
  client_secret?: string;
  status: string;
  metadata?: Record<string, string>;
}

interface StripeRefund {
  id: string;
  status: string;
}

interface StripeWebhookEvent {
  type: string;
  data: {
    object: StripeCheckoutSession | StripePaymentIntent;
  };
}

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly exchangeRateService: ExchangeRateService,
    private readonly opsAudit: OpsAuditService,
  ) {}

  async purchaseEpisode(
    userId: string,
    episodeId: string,
    method: PrismaPaymentMethod,
  ): Promise<PurchaseResult> {
    const episode = await this.prisma.episode.findUnique({
      where: { id: episodeId },
      include: { series: true },
    });

    if (!episode) {
      throw new NotFoundException(`Episode not found: ${episodeId}`);
    }

    if (episode.accessType === 'FREE') {
      throw new BadRequestException('Free episodes do not require payment.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException(`User not found: ${userId}`);
    }

    const existingPayment = await this.prisma.payment.findFirst({
      where: {
        userId,
        episodeId,
        status: 'COMPLETED',
      },
    });

    if (existingPayment) {
      throw new BadRequestException('Episode already purchased.');
    }

    const amount =
      method === 'KTN'
        ? (episode.priceKtn ?? new Prisma.Decimal(5))
        : (episode.priceFiat ?? new Prisma.Decimal(1.99));

    let ktnExchangeRate: Prisma.Decimal | null = null;

    if (method === 'KTN') {
      if (user.ktnBalance.lessThan(amount)) {
        throw new BadRequestException(
          `Insufficient KTN balance. Required: ${amount.toString()} KTN, current: ${user.ktnBalance.toString()} KTN`,
        );
      }

      try {
        const rate = await this.exchangeRateService.getLatestRate();
        ktnExchangeRate = rate.rateUsd;
      } catch {
        this.logger.warn('Latest exchange rate not found; skipping KTN rate snapshot.');
      }

      const result = await this.completeKtnPayment(
        userId,
        episodeId,
        episode.title,
        amount,
        user.ktnBalance,
        ktnExchangeRate,
      );

      return {
        payment: result.payment,
        ktnTransaction: result.ktnTransaction,
        checkoutUrl: null,
        clientSecret: null,
        pix: null,
      };
    }

    const pendingPayment = await this.prisma.payment.create({
      data: {
        userId,
        episodeId,
        method,
        status: 'PENDING',
        amount,
        ktnExchangeRate: null,
      },
    });

    if (method === 'CARD') {
      const stripeSession = await this.createStripeCheckoutSession({
        paymentId: pendingPayment.id,
        userId,
        episodeId,
        seriesTitle: episode.series.title,
        episodeTitle: episode.title,
        amount,
      });

      const payment = await this.prisma.payment.update({
        where: { id: pendingPayment.id },
        data: { externalTxId: stripeSession.id },
      });

      return {
        payment,
        ktnTransaction: null,
        checkoutUrl: stripeSession.url ?? null,
        clientSecret: null,
        pix: null,
      };
    }

    const pixKey = process.env.PIX_KEY;

    if (!pixKey) {
      await this.prisma.payment.update({
        where: { id: pendingPayment.id },
        data: { status: 'FAILED' },
      });
      throw new BadRequestException('PIX_KEY environment variable is not configured.');
    }

    const externalTxId = `pix_${pendingPayment.id}`;
    const payment = await this.prisma.payment.update({
      where: { id: pendingPayment.id },
      data: {
        externalTxId,
        pixKey,
      },
    });

    return {
      payment,
      ktnTransaction: null,
      checkoutUrl: null,
      clientSecret: null,
      pix: {
        key: pixKey,
        receiverName: process.env.PIX_RECEIVER_NAME ?? null,
        reference: externalTxId,
      },
    };
  }

  async confirmExternalPayment(dto: ExternalPaymentConfirmation) {
    const payment = await this.prisma.payment.findFirst({
      where: { externalTxId: dto.externalTxId },
    });

    if (!payment) {
      throw new NotFoundException(
        `External payment id not found: ${dto.externalTxId}`,
      );
    }

    if (payment.status === 'COMPLETED') {
      return payment;
    }

    if (payment.method === 'KTN') {
      throw new BadRequestException('KTN payments cannot be externally confirmed.');
    }

    return this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: dto.status,
        pixEndToEndId: dto.pixEndToEndId ?? payment.pixEndToEndId,
      },
    });
  }

  async refundPayment(
    paymentId: string,
    dto: RefundRequest = {},
  ): Promise<RefundResult> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        user: true,
        episode: true,
      },
    });

    if (!payment) {
      throw new NotFoundException(`Payment not found: ${paymentId}`);
    }

    if (payment.status === 'REFUNDED') {
      return {
        payment,
        ktnTransaction: null,
        externalRefundId: payment.refundExternalTxId,
      };
    }

    if (payment.status !== 'COMPLETED') {
      throw new BadRequestException(
        `Only completed payments can be refunded. Current status: ${payment.status}`,
      );
    }

    if (payment.method === 'KTN') {
      return this.refundKtnPayment(payment, dto.reason);
    }

    if (payment.method === 'CARD') {
      const refund = await this.createStripeRefund(payment.externalTxId);
      const refundedPayment = await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'REFUNDED',
          refundExternalTxId: refund.id,
          refundReason: dto.reason,
          refundedAt: new Date(),
        },
      });

      return {
        payment: refundedPayment,
        ktnTransaction: null,
        externalRefundId: refund.id,
      };
    }

    if (!dto.externalRefundId) {
      throw new BadRequestException(
        'CASH/PIX refunds require externalRefundId from the refund provider or operator.',
      );
    }

    const refundedPayment = await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'REFUNDED',
        refundExternalTxId: dto.externalRefundId,
        refundReason: dto.reason,
        refundedAt: new Date(),
      },
    });

    return {
      payment: refundedPayment,
      ktnTransaction: null,
      externalRefundId: dto.externalRefundId,
    };
  }

  async handleStripeWebhook(
    payload: unknown,
    signature: string | undefined,
    rawBody?: Buffer,
  ) {
    try {
      this.verifyStripeSignature(signature, rawBody);
    } catch (error) {
      incrementCounter(
        'ktoon_stripe_webhooks_total',
        'Stripe webhook events handled by result.',
        { result: 'rejected_signature' },
      );
      this.logger.warn(
        JSON.stringify({
          event: 'stripe_webhook_rejected',
          reason: error instanceof Error ? error.message : String(error),
        }),
      );
      throw error;
    }

    const event = payload as StripeWebhookEvent;
    const object = event.data?.object;
    const webhookPolicy = await this.opsAuditSettings();

    if (!object) {
      throw new BadRequestException('Invalid Stripe webhook payload.');
    }

    if (webhookPolicy.ignoredEventTypes.includes(event.type)) {
      incrementCounter(
        'ktoon_stripe_webhooks_total',
        'Stripe webhook events handled by result.',
        { result: 'ignored_by_policy', type: event.type },
      );
      return { ignored: true, type: event.type, policy: 'ignoredEventTypes' };
    }

    const externalTxId = object.id;
    const paymentId = object.metadata?.paymentId;

    if (!paymentId && !externalTxId) {
      throw new BadRequestException('Stripe webhook is missing a payment identifier.');
    }

    if (
      event.type === 'checkout.session.completed' ||
      event.type === 'payment_intent.succeeded'
    ) {
      const payment = await this.updateExternalPaymentStatus({
        paymentId,
        externalTxId,
        status: 'COMPLETED',
      });
      incrementCounter(
        'ktoon_stripe_webhooks_total',
        'Stripe webhook events handled by result.',
        { result: 'completed', type: event.type },
      );
      this.logger.log(
        JSON.stringify({
          event: 'stripe_webhook_completed',
          type: event.type,
          paymentId: payment.id,
          externalTxId,
        }),
      );
      return payment;
    }

    if (
      event.type === 'checkout.session.expired' ||
      event.type === 'payment_intent.payment_failed'
    ) {
      const payment = await this.updateExternalPaymentStatus({
        paymentId,
        externalTxId,
        status: 'FAILED',
      });
      incrementCounter(
        'ktoon_stripe_webhooks_total',
        'Stripe webhook events handled by result.',
        { result: 'failed', type: event.type },
      );
      this.logger.warn(
        JSON.stringify({
          event: 'stripe_webhook_failed_payment',
          type: event.type,
          paymentId: payment.id,
          externalTxId,
        }),
      );
      return payment;
    }

    incrementCounter(
      'ktoon_stripe_webhooks_total',
      'Stripe webhook events handled by result.',
      { result: 'ignored', type: event.type },
    );
    return { ignored: true, type: event.type };
  }

  async getPaymentHistory(
    userId: string,
    options?: { limit?: number; offset?: number },
  ): Promise<Payment[]> {
    return this.prisma.payment.findMany({
      where: { userId },
      include: {
        episode: {
          include: { series: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: options?.limit ?? 50,
      skip: options?.offset ?? 0,
    });
  }

  async getPaymentById(paymentId: string): Promise<Payment> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        episode: {
          include: { series: true },
        },
        user: true,
      },
    });

    if (!payment) {
      throw new NotFoundException(`Payment not found: ${paymentId}`);
    }

    return payment;
  }

  async getRevenueByPeriod(
    periodStart: Date,
    periodEnd: Date,
    agencyId?: string,
  ): Promise<{ totalRevenue: Prisma.Decimal; paymentCount: number }> {
    const whereClause: Prisma.PaymentWhereInput = {
      status: 'COMPLETED',
      createdAt: {
        gte: periodStart,
        lte: periodEnd,
      },
    };

    if (agencyId) {
      whereClause.episode = {
        series: {
          artistGroup: {
            agencyId,
          },
        },
      };
    }

    const payments = await this.prisma.payment.findMany({
      where: whereClause,
      select: { amount: true, ktnExchangeRate: true, method: true },
    });

    let totalRevenue = new Prisma.Decimal(0);

    for (const p of payments) {
      if (p.method === 'KTN' && p.ktnExchangeRate) {
        totalRevenue = totalRevenue.plus(p.amount.mul(p.ktnExchangeRate));
      } else {
        totalRevenue = totalRevenue.plus(p.amount);
      }
    }

    return { totalRevenue, paymentCount: payments.length };
  }

  async getPaymentStats(): Promise<Record<string, number>> {
    const results = await this.prisma.payment.groupBy({
      by: ['status'],
      _count: { id: true },
    });

    const stats: Record<string, number> = { total: 0 };

    for (const r of results) {
      stats[r.status] = r._count.id;
      stats.total += r._count.id;
    }

    return stats;
  }

  async getStripeWebhookFailures(options?: { limit?: number; offset?: number }) {
    const payments = await this.prisma.payment.findMany({
      where: {
        method: 'CARD',
        status: 'FAILED',
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            nickname: true,
          },
        },
        episode: {
          include: {
            series: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: options?.limit ?? 25,
      skip: options?.offset ?? 0,
    });

    const alerts = await this.prisma.opsAlert.findMany({
      where: {
        source: 'PAYMENT_WEBHOOK',
        refId: { in: payments.map((payment) => payment.id) },
      },
    });
    const alertByPayment = new Map(alerts.map((alert) => [alert.refId, alert]));

    return payments.map((payment) => ({
      ...payment,
      opsAlert: alertByPayment.get(payment.id) ?? null,
    }));
  }

  async updateStripeWebhookFailureOps(
    paymentId: string,
    input: {
      status?: OpsAlertStatus;
      severity?: OpsAlertSeverity;
      assignee?: string | null;
      notes?: string | null;
    },
    actor: AuthenticatedUser,
  ) {
    const payment = await this.getPaymentById(paymentId);
    const before = await this.prisma.opsAlert.upsert({
      where: {
        source_refId: {
          source: 'PAYMENT_WEBHOOK',
          refId: payment.id,
        },
      },
      create: {
        source: 'PAYMENT_WEBHOOK',
        refId: payment.id,
        title: 'Stripe webhook payment failure',
        severity: input.severity ?? 'HIGH',
        details: {
          paymentId: payment.id,
          externalTxId: payment.externalTxId,
          status: payment.status,
          amount: payment.amount.toString(),
          updatedAt: payment.updatedAt.toISOString(),
        },
      },
      update: {},
    });

    const now = new Date();
    const after = await this.prisma.opsAlert.update({
      where: { id: before.id },
      data: {
        status: input.status,
        severity: input.severity,
        assignee: input.assignee === undefined ? undefined : input.assignee,
        notes: input.notes === undefined ? undefined : input.notes,
        acknowledgedBy: input.status === 'ACKNOWLEDGED' ? actor.id : undefined,
        acknowledgedAt: input.status === 'ACKNOWLEDGED' ? now : undefined,
        resolvedBy:
          input.status === 'RESOLVED' || input.status === 'DISMISSED'
            ? actor.id
            : undefined,
        resolvedAt:
          input.status === 'RESOLVED' || input.status === 'DISMISSED'
            ? now
            : undefined,
      },
    });

    await this.opsAudit.record({
      actor,
      action: 'ops.payment_webhook.update',
      targetType: 'OpsAlert',
      targetId: after.id,
      before,
      after,
      metadata: { paymentId },
    });

    return after;
  }

  private async completeKtnPayment(
    userId: string,
    episodeId: string,
    episodeTitle: string,
    amount: Prisma.Decimal,
    balanceBefore: Prisma.Decimal,
    ktnExchangeRate: Prisma.Decimal | null,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          userId,
          episodeId,
          method: 'KTN',
          status: 'PENDING',
          amount,
          ktnExchangeRate,
        },
      });

      const balanceAfter = balanceBefore.minus(amount);

      await tx.user.update({
        where: { id: userId },
        data: { ktnBalance: balanceAfter },
      });

      const ktnTransaction = await tx.ktnTransaction.create({
        data: {
          userId,
          type: 'PURCHASE',
          amount,
          balanceBefore,
          balanceAfter,
          paymentId: payment.id,
          memo: `Episode purchase: ${episodeTitle}`,
        },
      });

      const completedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'COMPLETED' },
      });

      return { payment: completedPayment, ktnTransaction };
    });
  }

  private async refundKtnPayment(
    payment: Payment & {
      user: { ktnBalance: Prisma.Decimal };
      episode: { title: string };
    },
    reason?: string,
  ): Promise<RefundResult> {
    return this.prisma.$transaction(async (tx) => {
      const balanceBefore = payment.user.ktnBalance;
      const balanceAfter = balanceBefore.plus(payment.amount);

      await tx.user.update({
        where: { id: payment.userId },
        data: { ktnBalance: balanceAfter },
      });

      const ktnTransaction = await tx.ktnTransaction.create({
        data: {
          userId: payment.userId,
          type: 'REFUND',
          amount: payment.amount,
          balanceBefore,
          balanceAfter,
          paymentId: payment.id,
          memo: `Refund: ${payment.episode.title}${reason ? ` - ${reason}` : ''}`,
        },
      });

      const refundedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'REFUNDED',
          refundExternalTxId: ktnTransaction.id,
          refundReason: reason,
          refundedAt: new Date(),
        },
      });

      return {
        payment: refundedPayment,
        ktnTransaction,
        externalRefundId: ktnTransaction.id,
      };
    });
  }

  private async createStripeCheckoutSession(input: {
    paymentId: string;
    userId: string;
    episodeId: string;
    seriesTitle: string;
    episodeTitle: string;
    amount: Prisma.Decimal;
  }): Promise<StripeCheckoutSession> {
    const secretKey = process.env.STRIPE_SECRET_KEY;

    if (!secretKey) {
      await this.prisma.payment.update({
        where: { id: input.paymentId },
        data: { status: 'FAILED' },
      });
      throw new BadRequestException(
        'STRIPE_SECRET_KEY environment variable is not configured.',
      );
    }

    const successUrl =
      process.env.PAYMENT_SUCCESS_URL ??
      'http://localhost:3000/mypage?payment=success';
    const cancelUrl =
      process.env.PAYMENT_CANCEL_URL ??
      'http://localhost:3000/mypage?payment=cancel';

    const params = new URLSearchParams();
    params.set('mode', 'payment');
    params.set('success_url', successUrl);
    params.set('cancel_url', cancelUrl);
    params.set('line_items[0][quantity]', '1');
    params.set(
      'line_items[0][price_data][currency]',
      process.env.PAYMENT_CURRENCY ?? 'usd',
    );
    params.set(
      'line_items[0][price_data][product_data][name]',
      `${input.seriesTitle} - ${input.episodeTitle}`,
    );
    params.set(
      'line_items[0][price_data][unit_amount]',
      input.amount.mul(100).round().toString(),
    );
    params.set('metadata[paymentId]', input.paymentId);
    params.set('metadata[userId]', input.userId);
    params.set('metadata[episodeId]', input.episodeId);

    const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params,
    });

    const data = (await response.json()) as StripeCheckoutSession & {
      error?: { message?: string };
    };

    if (!response.ok) {
      await this.prisma.payment.update({
        where: { id: input.paymentId },
        data: { status: 'FAILED' },
      });
      throw new BadRequestException(
        data.error?.message ?? 'Failed to create Stripe Checkout session.',
      );
    }

    return data;
  }

  private async createStripeRefund(
    externalTxId: string | null,
  ): Promise<StripeRefund> {
    const secretKey = process.env.STRIPE_SECRET_KEY;

    if (!secretKey) {
      throw new BadRequestException(
        'STRIPE_SECRET_KEY environment variable is not configured.',
      );
    }

    if (!externalTxId) {
      throw new BadRequestException('CARD payment is missing externalTxId.');
    }

    const paymentIntentId = externalTxId.startsWith('cs_')
      ? await this.getPaymentIntentFromStripeSession(externalTxId, secretKey)
      : externalTxId;

    const params = new URLSearchParams();
    params.set('payment_intent', paymentIntentId);

    const response = await fetch('https://api.stripe.com/v1/refunds', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params,
    });

    const data = (await response.json()) as StripeRefund & {
      error?: { message?: string };
    };

    if (!response.ok) {
      throw new BadRequestException(
        data.error?.message ?? 'Failed to create Stripe refund.',
      );
    }

    return data;
  }

  private async getPaymentIntentFromStripeSession(
    sessionId: string,
    secretKey: string,
  ): Promise<string> {
    const response = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
      },
    );

    const data = (await response.json()) as StripeCheckoutSession & {
      error?: { message?: string };
    };

    if (!response.ok) {
      throw new BadRequestException(
        data.error?.message ?? 'Failed to retrieve Stripe Checkout session.',
      );
    }

    if (!data.payment_intent) {
      throw new BadRequestException(
        'Stripe Checkout session does not have a payment_intent yet.',
      );
    }

    return data.payment_intent;
  }

  private async updateExternalPaymentStatus(input: {
    paymentId?: string;
    externalTxId?: string;
    status: Extract<PaymentStatus, 'COMPLETED' | 'FAILED'>;
  }) {
    const payment = input.paymentId
      ? await this.prisma.payment.findUnique({ where: { id: input.paymentId } })
      : await this.prisma.payment.findFirst({
          where: { externalTxId: input.externalTxId },
        });

    if (!payment) {
      throw new NotFoundException('Payment to update was not found.');
    }

    if (payment.status === 'COMPLETED') {
      return payment;
    }

    const updated = await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: input.status,
        externalTxId: payment.externalTxId ?? input.externalTxId,
      },
    });
    incrementCounter(
      'ktoon_payment_status_updates_total',
      'Payment status updates by source and status.',
      { source: 'external_provider', status: input.status, method: payment.method },
    );
    return updated;
  }

  private verifyStripeSignature(signature: string | undefined, rawBody?: Buffer) {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
      if (process.env.NODE_ENV === 'production') {
        throw new UnauthorizedException(
          'STRIPE_WEBHOOK_SECRET is required in production.',
        );
      }
      return;
    }

    if (!signature || !rawBody) {
      throw new UnauthorizedException('Missing Stripe webhook signature.');
    }

    const timestamp = signature
      .split(',')
      .find((part) => part.startsWith('t='))
      ?.slice(2);
    const expectedSignature = signature
      .split(',')
      .find((part) => part.startsWith('v1='))
      ?.slice(3);

    if (!timestamp || !expectedSignature) {
      throw new UnauthorizedException('Invalid Stripe webhook signature format.');
    }

    const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
    const digest = createHmac('sha256', webhookSecret)
      .update(signedPayload)
      .digest('hex');
    const digestBuffer = Buffer.from(digest, 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');

    if (
      digestBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(digestBuffer, expectedBuffer)
    ) {
      throw new UnauthorizedException('Stripe webhook signature verification failed.');
    }
  }

  private async opsAuditSettings() {
    return this.prisma.opsSetting
      .findUnique({ where: { key: 'webhookPolicy' } })
      .then((setting) => {
        const value = (setting?.value ?? {}) as {
          ignoredEventTypes?: unknown;
          retryFailedWebhooks?: unknown;
          maxRetryAttempts?: unknown;
          retryDelayMinutes?: unknown;
        };
        return {
          retryFailedWebhooks: Boolean(value.retryFailedWebhooks),
          maxRetryAttempts: Number(value.maxRetryAttempts ?? 3),
          retryDelayMinutes: Number(value.retryDelayMinutes ?? 10),
          ignoredEventTypes: Array.isArray(value.ignoredEventTypes)
            ? value.ignoredEventTypes.filter(
                (item): item is string => typeof item === 'string',
              )
            : [],
        };
      });
  }
}
