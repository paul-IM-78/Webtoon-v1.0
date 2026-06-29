import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type OpsAlertSeverity, type OpsAlertStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { OpsAuditService } from './ops-audit.service.js';
import {
  OPS_SETTING_DEFAULTS,
  type AlertRuleSettings,
  type OpsSettingKey,
  type OpsSettingsBundle,
  type RetryPolicySettings,
  type WatchdogSettings,
  type WebhookPolicySettings,
} from './ops-settings.js';

interface UpdateAlertInput {
  status?: OpsAlertStatus;
  severity?: OpsAlertSeverity;
  assignee?: string | null;
  notes?: string | null;
}

@Injectable()
export class OpsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: OpsAuditService,
  ) {}

  async listAlerts() {
    await this.syncDerivedAlerts();
    return this.prisma.opsAlert.findMany({
      orderBy: [{ status: 'asc' }, { severity: 'desc' }, { updatedAt: 'desc' }],
      take: 100,
    });
  }

  async updateAlert(
    id: string,
    input: UpdateAlertInput,
    actor: AuthenticatedUser,
    action = 'ops.alert.update',
  ) {
    const before = await this.prisma.opsAlert.findUnique({ where: { id } });
    if (!before) throw new NotFoundException(`Ops alert not found: ${id}`);

    const now = new Date();
    const data: Prisma.OpsAlertUpdateInput = {
      severity: input.severity,
      status: input.status,
      assignee: input.assignee === undefined ? undefined : input.assignee,
      notes: input.notes === undefined ? undefined : input.notes,
    };

    if (input.status === 'ACKNOWLEDGED') {
      data.acknowledgedBy = actor.id;
      data.acknowledgedAt = now;
    }

    if (input.status === 'RESOLVED' || input.status === 'DISMISSED') {
      data.resolvedBy = actor.id;
      data.resolvedAt = now;
    }

    const after = await this.prisma.opsAlert.update({
      where: { id },
      data,
    });

    await this.audit.record({
      actor,
      action,
      targetType: 'OpsAlert',
      targetId: id,
      before,
      after,
    });

    return after;
  }

  async acknowledgeAlert(id: string, actor: AuthenticatedUser) {
    return this.updateAlert(
      id,
      { status: 'ACKNOWLEDGED' },
      actor,
      'ops.alert.acknowledge',
    );
  }

  async listAuditLogs(options?: { targetType?: string; targetId?: string }) {
    return this.prisma.opsAuditLog.findMany({
      where: {
        ...(options?.targetType ? { targetType: options.targetType } : {}),
        ...(options?.targetId ? { targetId: options.targetId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async syncDerivedAlerts() {
    const alertRules = await this.getSetting('alertRules');
    if (!alertRules.autoCreateAlerts) return;

    const [transactions, payments] = await Promise.all([
      this.prisma.transaction.findMany({
        where: { status: { in: ['FAILED', 'RETRYING'] } },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      }),
      this.prisma.payment.findMany({
        where: { method: 'CARD', status: 'FAILED' },
        include: {
          user: { select: { id: true, email: true, nickname: true } },
          episode: {
            include: {
              series: { select: { id: true, title: true } },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      }),
    ]);

    await Promise.all([
      ...transactions.map((tx) =>
        this.prisma.opsAlert.upsert({
          where: {
            source_refId: {
              source: 'SOLANA_TX',
              refId: tx.id,
            },
          },
          create: {
            source: 'SOLANA_TX',
            refId: tx.id,
            title: `Solana transaction ${tx.status.toLowerCase()}`,
            severity:
              tx.status === 'FAILED'
                ? alertRules.solanaFailureSeverity
                : alertRules.solanaRetryingSeverity,
            details: {
              transactionId: tx.id,
              status: tx.status,
              type: tx.type,
              walletAddress: tx.walletAddress,
              txHash: tx.txHash,
              retryCount: tx.retryCount,
              maxRetries: tx.maxRetries,
              lastError: tx.lastError,
              updatedAt: tx.updatedAt.toISOString(),
            },
          },
          update: {
            title: `Solana transaction ${tx.status.toLowerCase()}`,
            details: {
              transactionId: tx.id,
              status: tx.status,
              type: tx.type,
              walletAddress: tx.walletAddress,
              txHash: tx.txHash,
              retryCount: tx.retryCount,
              maxRetries: tx.maxRetries,
              lastError: tx.lastError,
              updatedAt: tx.updatedAt.toISOString(),
            },
          },
        }),
      ),
      ...payments.map((payment) =>
        this.prisma.opsAlert.upsert({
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
            severity: alertRules.webhookFailureSeverity,
            details: {
              paymentId: payment.id,
              externalTxId: payment.externalTxId,
              status: payment.status,
              amount: payment.amount.toString(),
              user: payment.user,
              episode: {
                id: payment.episode.id,
                title: payment.episode.title,
                series: payment.episode.series,
              },
              updatedAt: payment.updatedAt.toISOString(),
            },
          },
          update: {
            details: {
              paymentId: payment.id,
              externalTxId: payment.externalTxId,
              status: payment.status,
              amount: payment.amount.toString(),
              user: payment.user,
              episode: {
                id: payment.episode.id,
                title: payment.episode.title,
                series: payment.episode.series,
              },
              updatedAt: payment.updatedAt.toISOString(),
            },
          },
        }),
      ),
    ]);
  }

  async getSettings(): Promise<OpsSettingsBundle> {
    const [watchdog, retryPolicy, alertRules, webhookPolicy] =
      await Promise.all([
        this.getSetting('watchdog'),
        this.getSetting('retryPolicy'),
        this.getSetting('alertRules'),
        this.getSetting('webhookPolicy'),
      ]);

    return {
      watchdog,
      retryPolicy,
      alertRules,
      webhookPolicy,
    };
  }

  async updateSettings(
    input: Partial<OpsSettingsBundle>,
    actor: AuthenticatedUser,
  ): Promise<OpsSettingsBundle> {
    const before = await this.getSettings();
    const next = this.normalizeSettings({ ...before, ...input });

    await Promise.all(
      (Object.keys(next) as OpsSettingKey[]).map((key) =>
        this.prisma.opsSetting.upsert({
          where: { key },
          create: {
            key,
            value: next[key] as unknown as Prisma.InputJsonValue,
            updatedBy: actor.id,
          },
          update: {
            value: next[key] as unknown as Prisma.InputJsonValue,
            updatedBy: actor.id,
          },
        }),
      ),
    );

    await this.audit.record({
      actor,
      action: 'ops.settings.update',
      targetType: 'OpsSetting',
      targetId: 'bundle',
      before,
      after: next,
    });

    return next;
  }

  async getWatchdogSettings(): Promise<WatchdogSettings> {
    return this.getSetting('watchdog');
  }

  async getRetryPolicySettings(): Promise<RetryPolicySettings> {
    return this.getSetting('retryPolicy');
  }

  async getWebhookPolicySettings(): Promise<WebhookPolicySettings> {
    return this.getSetting('webhookPolicy');
  }

  private async getSetting<K extends OpsSettingKey>(
    key: K,
  ): Promise<OpsSettingsBundle[K]> {
    const row = await this.prisma.opsSetting.findUnique({ where: { key } });
    const defaults = OPS_SETTING_DEFAULTS[key];
    if (!row) return defaults;
    return this.normalizeSetting(key, row.value);
  }

  private normalizeSettings(settings: OpsSettingsBundle): OpsSettingsBundle {
    return {
      watchdog: this.normalizeSetting('watchdog', settings.watchdog),
      retryPolicy: this.normalizeSetting('retryPolicy', settings.retryPolicy),
      alertRules: this.normalizeSetting('alertRules', settings.alertRules),
      webhookPolicy: this.normalizeSetting('webhookPolicy', settings.webhookPolicy),
    };
  }

  private normalizeSetting<K extends OpsSettingKey>(
    key: K,
    value: unknown,
  ): OpsSettingsBundle[K] {
    const source = {
      ...(OPS_SETTING_DEFAULTS[key] as unknown as Record<string, unknown>),
      ...((value ?? {}) as Record<string, unknown>),
    };

    if (key === 'watchdog') {
      return {
        staleThresholdMinutes: this.clampNumber(
          source.staleThresholdMinutes,
          1,
          1440,
          OPS_SETTING_DEFAULTS.watchdog.staleThresholdMinutes,
        ),
        retryingExtraMinutes: this.clampNumber(
          source.retryingExtraMinutes,
          0,
          1440,
          OPS_SETTING_DEFAULTS.watchdog.retryingExtraMinutes,
        ),
        scanLimit: this.clampNumber(
          source.scanLimit,
          1,
          500,
          OPS_SETTING_DEFAULTS.watchdog.scanLimit,
        ),
      } as OpsSettingsBundle[K];
    }

    if (key === 'retryPolicy') {
      return {
        maxRetries: this.clampNumber(
          source.maxRetries,
          0,
          20,
          OPS_SETTING_DEFAULTS.retryPolicy.maxRetries,
        ),
        bullmqAttempts: this.clampNumber(
          source.bullmqAttempts,
          1,
          25,
          OPS_SETTING_DEFAULTS.retryPolicy.bullmqAttempts,
        ),
        backoffInitialDelayMs: this.clampNumber(
          source.backoffInitialDelayMs,
          100,
          600000,
          OPS_SETTING_DEFAULTS.retryPolicy.backoffInitialDelayMs,
        ),
      } as OpsSettingsBundle[K];
    }

    if (key === 'alertRules') {
      return {
        autoCreateAlerts: Boolean(source.autoCreateAlerts),
        solanaFailureSeverity: this.normalizeSeverity(
          source.solanaFailureSeverity,
          OPS_SETTING_DEFAULTS.alertRules.solanaFailureSeverity,
        ),
        solanaRetryingSeverity: this.normalizeSeverity(
          source.solanaRetryingSeverity,
          OPS_SETTING_DEFAULTS.alertRules.solanaRetryingSeverity,
        ),
        webhookFailureSeverity: this.normalizeSeverity(
          source.webhookFailureSeverity,
          OPS_SETTING_DEFAULTS.alertRules.webhookFailureSeverity,
        ),
      } as OpsSettingsBundle[K];
    }

    return {
      retryFailedWebhooks: Boolean(source.retryFailedWebhooks),
      maxRetryAttempts: this.clampNumber(
        source.maxRetryAttempts,
        0,
        20,
        OPS_SETTING_DEFAULTS.webhookPolicy.maxRetryAttempts,
      ),
      retryDelayMinutes: this.clampNumber(
        source.retryDelayMinutes,
        1,
        1440,
        OPS_SETTING_DEFAULTS.webhookPolicy.retryDelayMinutes,
      ),
      ignoredEventTypes: Array.isArray(source.ignoredEventTypes)
        ? source.ignoredEventTypes
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter(Boolean)
        : OPS_SETTING_DEFAULTS.webhookPolicy.ignoredEventTypes,
    } as OpsSettingsBundle[K];
  }

  private clampNumber(
    value: unknown,
    min: number,
    max: number,
    fallback: number,
  ) {
    const next = Number(value);
    if (!Number.isFinite(next)) return fallback;
    return Math.min(Math.max(Math.round(next), min), max);
  }

  private normalizeSeverity(value: unknown, fallback: OpsAlertSeverity) {
    return value === 'LOW' ||
      value === 'MEDIUM' ||
      value === 'HIGH' ||
      value === 'CRITICAL'
      ? value
      : fallback;
  }
}
