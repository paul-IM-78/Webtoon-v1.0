import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Settlement, SettlementStatus } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { PaymentService } from '../payment/payment.service.js';
import { SolanaService } from '../blockchain/solana.service.js';
import { ExchangeRateService } from '../exchange-rate/exchange-rate.service.js';
import { incrementCounter } from '../../common/observability/metrics.registry.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';

const PLATFORM_FEE_BPS = 2000;

type SettlementWithAgency = Prisma.SettlementGetPayload<{
  include: { agency: true };
}>;

type SettlementPayoutPlan = {
  recipientType: 'AGENCY' | 'ARTIST';
  agencyId?: string;
  artistProfileId?: string;
  userId?: string;
  walletAddress: string;
  shareBps?: number;
  amountUsd: Prisma.Decimal;
};

interface SettlementPreview {
  agencyId: string;
  agencyName: string;
  periodStart: Date;
  periodEnd: Date;
  totalRevenue: string;
  platformFee: string;
  agencyPayout: string;
  artistPayout: string;
  paymentCount: number;
}

interface CreateSettlementInput {
  agencyId: string;
  periodStart: Date;
  periodEnd: Date;
  requestedBy?: string;
  actor?: AuthenticatedUser;
}

interface ApprovalInput {
  actorId: string;
}

interface RejectionInput {
  actorId: string;
  reason: string;
}

@Injectable()
export class SettlementService {
  private readonly logger = new Logger(SettlementService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentService: PaymentService,
    private readonly solanaService: SolanaService,
    private readonly exchangeRateService: ExchangeRateService,
  ) {}

  async calculateSettlement(
    agencyId: string,
    periodStart: Date,
    periodEnd: Date,
    actor?: AuthenticatedUser,
  ): Promise<SettlementPreview> {
    await this.assertAgencyAccess(actor, agencyId);

    const agency = await this.prisma.agency.findUnique({
      where: { id: agencyId },
    });

    if (!agency) {
      throw new NotFoundException(`Agency not found: ${agencyId}`);
    }

    if (periodStart >= periodEnd) {
      throw new BadRequestException('periodStart must be before periodEnd.');
    }

    const { totalRevenue, paymentCount } =
      await this.paymentService.getRevenueByPeriod(
        periodStart,
        periodEnd,
        agencyId,
      );

    if (totalRevenue.equals(0)) {
      throw new BadRequestException('No revenue exists for this period.');
    }

    const platformFee = totalRevenue.mul(PLATFORM_FEE_BPS).div(10000);
    const netRevenue = totalRevenue.minus(platformFee);
    const agencyPayout = netRevenue.mul(agency.agencyShareBps).div(10000);
    const artistPayout = netRevenue.minus(agencyPayout);

    return {
      agencyId: agency.id,
      agencyName: agency.name,
      periodStart,
      periodEnd,
      totalRevenue: totalRevenue.toString(),
      platformFee: platformFee.toString(),
      agencyPayout: agencyPayout.toString(),
      artistPayout: artistPayout.toString(),
      paymentCount,
    };
  }

  async createSettlement(
    agencyIdOrInput: string | CreateSettlementInput,
    periodStart?: Date,
    periodEnd?: Date,
  ): Promise<Settlement> {
    const input: CreateSettlementInput =
      typeof agencyIdOrInput === 'string'
        ? {
            agencyId: agencyIdOrInput,
            periodStart: periodStart as Date,
            periodEnd: periodEnd as Date,
          }
        : agencyIdOrInput;

    if (!input.periodStart || !input.periodEnd) {
      throw new BadRequestException('Settlement period is required.');
    }

    const preview = await this.calculateSettlement(
      input.agencyId,
      input.periodStart,
      input.periodEnd,
      input.actor,
    );

    const existing = await this.prisma.settlement.findFirst({
      where: {
        agencyId: input.agencyId,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        status: { notIn: ['REJECTED', 'FAILED'] },
      },
    });

    if (existing) {
      throw new BadRequestException(
        `Settlement already exists for this agency and period: ${existing.id}`,
      );
    }

    const agencyPayout = new Prisma.Decimal(preview.agencyPayout);
    const artistPayout = new Prisma.Decimal(preview.artistPayout);
    const payoutPlan = await this.buildPayoutPlan({
      agencyId: input.agencyId,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      agencyPayout,
      artistPayout,
    });

    const settlement = await this.prisma.settlement.create({
      data: {
        agencyId: input.agencyId,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        totalRevenue: new Prisma.Decimal(preview.totalRevenue),
        platformFee: new Prisma.Decimal(preview.platformFee),
        agencyPayout,
        artistPayout,
        status: 'PENDING',
        requestedBy: input.requestedBy ?? null,
        settledAt: null,
        payouts: {
          create: payoutPlan.map((payout) => ({
            recipientType: payout.recipientType,
            agencyId: payout.agencyId ?? null,
            artistProfileId: payout.artistProfileId ?? null,
            userId: payout.userId ?? null,
            walletAddress: payout.walletAddress,
            shareBps: payout.shareBps ?? null,
            amountUsd: payout.amountUsd,
          })),
        },
      },
    });

    this.logger.log(
      `Settlement requested: id=${settlement.id} agency=${input.agencyId} revenue=${preview.totalRevenue}`,
    );

    return settlement;
  }

  async approveSettlement(
    settlementId: string,
    input: ApprovalInput,
    actor?: AuthenticatedUser,
  ): Promise<Settlement> {
    const settlement = await this.getSettlementWithPayoutsOrThrow(
      settlementId,
      actor,
    );

    if (settlement.status !== 'PENDING') {
      throw new BadRequestException(
        `Only PENDING settlements can be approved. Current status: ${settlement.status}`,
      );
    }

    return this.prisma.settlement.update({
      where: { id: settlementId },
      data: {
        status: 'APPROVED',
        approvedBy: input.actorId,
        approvedAt: new Date(),
        rejectedBy: null,
        rejectedAt: null,
        rejectionReason: null,
      },
    });
  }

  async rejectSettlement(
    settlementId: string,
    input: RejectionInput,
    actor?: AuthenticatedUser,
  ): Promise<Settlement> {
    const settlement = await this.getSettlementOrThrow(settlementId, actor);

    if (settlement.status !== 'PENDING') {
      throw new BadRequestException(
        `Only PENDING settlements can be rejected. Current status: ${settlement.status}`,
      );
    }

    return this.prisma.settlement.update({
      where: { id: settlementId },
      data: {
        status: 'REJECTED',
        rejectedBy: input.actorId,
        rejectedAt: new Date(),
        rejectionReason: input.reason,
      },
    });
  }

  async executeSettlement(
    settlementId: string,
    actor?: AuthenticatedUser,
  ): Promise<Settlement> {
    const settlement = await this.getSettlementWithPayoutsOrThrow(
      settlementId,
      actor,
    );

    if (settlement.status === 'SETTLED' || settlement.settledAt) {
      throw new BadRequestException('Settlement is already settled.');
    }

    if (settlement.status !== 'APPROVED') {
      throw new BadRequestException(
        `Only APPROVED settlements can be executed. Current status: ${settlement.status}`,
      );
    }

    const mintAddress = process.env.KTN_MINT_ADDRESS;
    if (!mintAddress) {
      throw new BadRequestException(
        'KTN_MINT_ADDRESS environment variable is required.',
      );
    }

    await this.prisma.settlement.update({
      where: { id: settlementId },
      data: { status: 'EXECUTING', failureReason: null },
    });

    try {
      const rate = await this.exchangeRateService.getLatestRate();
      let firstTxSig: string | null = null;

      for (const payout of settlement.payouts) {
        if (payout.status === 'PAID') {
          firstTxSig ??= payout.solanaTxSig;
          continue;
        }

        try {
          const amountKtn = payout.amountUsd.div(rate.rateUsd);
          const transfer = await this.solanaService.transferSplToken({
            recipientWalletAddress: payout.walletAddress,
            mintAddress,
            amount: amountKtn.toFixed(),
            memo: `settlement:${settlement.id}:payout:${payout.id}`,
          });

          await this.prisma.settlementPayout.update({
            where: { id: payout.id },
            data: {
              status: 'PAID',
              amountKtn,
              solanaTxSig: transfer.txHash,
              paidAt: new Date(),
              failureReason: null,
            },
          });

          firstTxSig ??= transfer.txHash;
          incrementCounter(
            'ktoon_settlement_payouts_total',
            'Settlement payout transfer results.',
            { result: 'paid', recipient_type: payout.recipientType },
          );
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          await this.prisma.settlementPayout.update({
            where: { id: payout.id },
            data: {
              status: 'FAILED',
              failureReason: message,
            },
          });
          incrementCounter(
            'ktoon_settlement_payouts_total',
            'Settlement payout transfer results.',
            { result: 'failed', recipient_type: payout.recipientType },
          );
          this.logger.error(
            JSON.stringify({
              event: 'settlement_payout_failed',
              settlementId,
              payoutId: payout.id,
              recipientType: payout.recipientType,
              message,
            }),
          );
          throw error;
        }
      }

      const updatedSettlement = await this.prisma.settlement.update({
        where: { id: settlementId },
        data: {
          status: 'SETTLED',
          settledAt: new Date(),
          solanaTxSig: firstTxSig,
        },
      });

      this.logger.log(
        JSON.stringify({
          event: 'settlement_executed',
          settlementId,
          payouts: settlement.payouts.length,
          firstTxSig: firstTxSig?.slice(0, 16) ?? null,
        }),
      );
      incrementCounter(
        'ktoon_settlements_total',
        'Settlement execution results.',
        { result: 'settled' },
      );

      return updatedSettlement;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.prisma.settlement.update({
        where: { id: settlementId },
        data: {
          status: 'FAILED',
          failureReason: message,
        },
      });
      incrementCounter(
        'ktoon_settlements_total',
        'Settlement execution results.',
        { result: 'failed' },
      );
      this.logger.error(
        JSON.stringify({
          event: 'settlement_execution_failed',
          settlementId,
          message,
        }),
      );
      throw error;
    }
  }

  async getSettlements(options?: {
    agencyId?: string;
    status?: SettlementStatus;
    limit?: number;
    offset?: number;
    actor?: AuthenticatedUser;
  }): Promise<Settlement[]> {
    const agencyWhere = await this.buildAgencyWhere(
      options?.actor,
      options?.agencyId,
    );

    return this.prisma.settlement.findMany({
      where: {
        ...agencyWhere,
        ...(options?.status ? { status: options.status } : {}),
      },
      include: { agency: true, payouts: true },
      orderBy: { createdAt: 'desc' },
      take: options?.limit ?? 50,
      skip: options?.offset ?? 0,
    });
  }

  async getSettlementStats(actor?: AuthenticatedUser): Promise<{
    totalSettlements: number;
    completedSettlements: number;
    pendingSettlements: number;
    approvedSettlements: number;
    rejectedSettlements: number;
    failedSettlements: number;
    totalRevenue: string;
    totalPlatformFee: string;
  }> {
    const agencyWhere = await this.buildAgencyWhere(actor);
    const all = await this.prisma.settlement.findMany({
      where: agencyWhere,
      select: {
        status: true,
        totalRevenue: true,
        platformFee: true,
      },
    });

    let totalRevenue = new Prisma.Decimal(0);
    let totalPlatformFee = new Prisma.Decimal(0);
    const counts: Record<SettlementStatus, number> = {
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
      EXECUTING: 0,
      SETTLED: 0,
      FAILED: 0,
    };

    for (const settlement of all) {
      totalRevenue = totalRevenue.plus(settlement.totalRevenue);
      totalPlatformFee = totalPlatformFee.plus(settlement.platformFee);
      counts[settlement.status] += 1;
    }

    return {
      totalSettlements: all.length,
      completedSettlements: counts.SETTLED,
      pendingSettlements: counts.PENDING,
      approvedSettlements: counts.APPROVED + counts.EXECUTING,
      rejectedSettlements: counts.REJECTED,
      failedSettlements: counts.FAILED,
      totalRevenue: totalRevenue.toString(),
      totalPlatformFee: totalPlatformFee.toString(),
    };
  }

  private async buildPayoutPlan(input: {
    agencyId: string;
    periodStart: Date;
    periodEnd: Date;
    agencyPayout: Prisma.Decimal;
    artistPayout: Prisma.Decimal;
  }): Promise<SettlementPayoutPlan[]> {
    const agency = await this.prisma.agency.findUnique({
      where: { id: input.agencyId },
    });

    if (!agency?.walletAddress) {
      throw new BadRequestException(
        'Agency walletAddress is required to create settlement payouts.',
      );
    }

    const payoutPlan: SettlementPayoutPlan[] = [
      {
        recipientType: 'AGENCY',
        agencyId: agency.id,
        walletAddress: agency.walletAddress,
        shareBps: agency.agencyShareBps,
        amountUsd: input.agencyPayout,
      },
    ];

    if (input.artistPayout.equals(0)) {
      return payoutPlan;
    }

    const payments = await this.prisma.payment.findMany({
      where: {
        status: 'COMPLETED',
        createdAt: {
          gte: input.periodStart,
          lte: input.periodEnd,
        },
        episode: {
          series: {
            artistGroup: {
              agencyId: input.agencyId,
            },
          },
        },
      },
      include: {
        episode: {
          include: {
            series: {
              include: {
                artistGroup: {
                  include: {
                    members: {
                      include: { user: true },
                    },
                    shareRules: {
                      include: {
                        artistProfile: {
                          include: { user: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const groupRevenue = new Map<string, Prisma.Decimal>();
    const groups = new Map<string, (typeof payments)[number]['episode']['series']['artistGroup']>();
    let totalRevenue = new Prisma.Decimal(0);

    for (const payment of payments) {
      const revenue =
        payment.method === 'KTN' && payment.ktnExchangeRate
          ? payment.amount.mul(payment.ktnExchangeRate)
          : payment.amount;
      const group = payment.episode.series.artistGroup;
      const previous = groupRevenue.get(group.id) ?? new Prisma.Decimal(0);

      groupRevenue.set(group.id, previous.plus(revenue));
      groups.set(group.id, group);
      totalRevenue = totalRevenue.plus(revenue);
    }

    if (totalRevenue.equals(0)) {
      throw new BadRequestException('Cannot build artist payouts without revenue.');
    }

    const artistPayouts = new Map<
      string,
      {
        artistProfileId: string;
        userId: string;
        walletAddress: string;
        weightedShareBps: number;
        amountUsd: Prisma.Decimal;
      }
    >();

    for (const [groupId, revenue] of groupRevenue) {
      const group = groups.get(groupId);
      if (!group) continue;

      const groupPool = input.artistPayout.mul(revenue).div(totalRevenue);
      const rules =
        group.shareRules.length > 0
          ? group.shareRules.map((rule) => ({
              artistProfileId: rule.artistProfileId,
              userId: rule.artistProfile.userId,
              walletAddress: rule.artistProfile.user.walletAddress,
              bps: rule.shareBps,
            }))
          : group.members.map((member) => ({
              artistProfileId: member.id,
              userId: member.userId,
              walletAddress: member.user.walletAddress,
              bps: Math.floor(10000 / Math.max(group.members.length, 1)),
            }));

      const totalBps = rules.reduce((sum, rule) => sum + rule.bps, 0);
      if (rules.length === 0 || totalBps <= 0) {
        throw new BadRequestException(
          `Artist group has no payout rules or members: ${group.id}`,
        );
      }

      for (const rule of rules) {
        if (!rule.walletAddress) {
          throw new BadRequestException(
            `Artist walletAddress is required: ${rule.artistProfileId}`,
          );
        }

        const amountUsd = groupPool.mul(rule.bps).div(totalBps);
        const existing = artistPayouts.get(rule.artistProfileId);

        if (existing) {
          existing.amountUsd = existing.amountUsd.plus(amountUsd);
          existing.weightedShareBps += rule.bps;
        } else {
          artistPayouts.set(rule.artistProfileId, {
            artistProfileId: rule.artistProfileId,
            userId: rule.userId,
            walletAddress: rule.walletAddress,
            weightedShareBps: rule.bps,
            amountUsd,
          });
        }
      }
    }

    for (const payout of artistPayouts.values()) {
      payoutPlan.push({
        recipientType: 'ARTIST',
        artistProfileId: payout.artistProfileId,
        userId: payout.userId,
        walletAddress: payout.walletAddress,
        shareBps: payout.weightedShareBps,
        amountUsd: payout.amountUsd,
      });
    }

    return payoutPlan;
  }

  private async buildAgencyWhere(
    actor?: AuthenticatedUser,
    requestedAgencyId?: string,
  ): Promise<Prisma.SettlementWhereInput> {
    if (!actor || actor.role === 'SUPER_ADMIN') {
      return requestedAgencyId ? { agencyId: requestedAgencyId } : {};
    }

    const agencyIds = await this.getAgencyAdminAgencyIds(actor);

    if (requestedAgencyId) {
      if (!agencyIds.includes(requestedAgencyId)) {
        throw new ForbiddenException(
          'Agency admin cannot access settlements for this agency.',
        );
      }

      return { agencyId: requestedAgencyId };
    }

    return { agencyId: { in: agencyIds } };
  }

  private async assertAgencyAccess(
    actor: AuthenticatedUser | undefined,
    agencyId: string,
  ) {
    await this.buildAgencyWhere(actor, agencyId);
  }

  private async getAgencyAdminAgencyIds(actor: AuthenticatedUser) {
    if (actor.role !== 'AGENCY_ADMIN') {
      throw new ForbiddenException('Settlement access requires agency scope.');
    }

    const assignments = await this.prisma.agencyAdmin.findMany({
      where: { userId: actor.id },
      select: { agencyId: true },
    });
    const agencyIds = assignments.map((assignment) => assignment.agencyId);

    if (agencyIds.length === 0) {
      throw new ForbiddenException(
        'Agency admin is not assigned to any agency.',
      );
    }

    return agencyIds;
  }

  private async getSettlementWithPayoutsOrThrow(
    settlementId: string,
    actor?: AuthenticatedUser,
  ): Promise<Prisma.SettlementGetPayload<{ include: { agency: true; payouts: true } }>> {
    const settlement = await this.prisma.settlement.findUnique({
      where: { id: settlementId },
      include: { agency: true, payouts: true },
    });

    if (!settlement) {
      throw new NotFoundException(`Settlement not found: ${settlementId}`);
    }

    if (!settlement.agencyId && actor?.role === 'AGENCY_ADMIN') {
      throw new ForbiddenException(
        'Agency admin cannot access unassigned settlements.',
      );
    }
    if (settlement.agencyId) await this.assertAgencyAccess(actor, settlement.agencyId);

    return settlement;
  }

  private async getSettlementOrThrow(
    settlementId: string,
    actor?: AuthenticatedUser,
  ): Promise<Settlement> {
    const settlement = await this.prisma.settlement.findUnique({
      where: { id: settlementId },
    });

    if (!settlement) {
      throw new NotFoundException(`Settlement not found: ${settlementId}`);
    }

    if (!settlement.agencyId && actor?.role === 'AGENCY_ADMIN') {
      throw new ForbiddenException(
        'Agency admin cannot access unassigned settlements.',
      );
    }
    if (settlement.agencyId) await this.assertAgencyAccess(actor, settlement.agencyId);

    return settlement;
  }

}
