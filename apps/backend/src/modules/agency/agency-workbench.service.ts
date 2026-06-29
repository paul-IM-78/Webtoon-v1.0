import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma, type SettlementStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';

interface AgencyWorkbenchFilters {
  q?: string;
  agencyId?: string;
  groupId?: string;
  settlementStatus?: SettlementStatus;
}

@Injectable()
export class AgencyWorkbenchService {
  constructor(private readonly prisma: PrismaService) {}

  async getWorkbench(user: AuthenticatedUser, filters: AgencyWorkbenchFilters) {
    const agencyIds = await this.getAgencyAdminAgencyIds(user);
    const agencyId = this.normalizeAgencyId(filters.agencyId, agencyIds);
    const scopedAgencyIds = agencyId ? [agencyId] : agencyIds;
    const query = filters.q?.trim();

    const [agencies, groups, settlements] = await Promise.all([
      this.prisma.agency.findMany({
        where: { id: { in: scopedAgencyIds } },
        include: { artistGroups: { select: { id: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.artistGroup.findMany({
        where: {
          agencyId: { in: scopedAgencyIds },
          ...(filters.groupId ? { id: filters.groupId } : {}),
          ...(query
            ? {
                OR: [
                  { name: { contains: query, mode: 'insensitive' } },
                  {
                    members: {
                      some: {
                        OR: [
                          { penName: { contains: query, mode: 'insensitive' } },
                          {
                            user: {
                              email: { contains: query, mode: 'insensitive' },
                            },
                          },
                        ],
                      },
                    },
                  },
                  {
                    series: {
                      some: {
                        title: { contains: query, mode: 'insensitive' },
                      },
                    },
                  },
                ],
              }
            : {}),
        },
        include: {
          agency: true,
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  nickname: true,
                  walletAddress: true,
                },
              },
            },
            orderBy: { penName: 'asc' },
          },
          series: {
            include: {
              genres: true,
              favorites: { select: { id: true } },
              episodes: {
                orderBy: { episodeNumber: 'asc' },
                include: {
                  payments: {
                    where: { status: 'COMPLETED' },
                    select: {
                      id: true,
                      amount: true,
                      ktnExchangeRate: true,
                      method: true,
                    },
                  },
                  readHistory: { select: { id: true } },
                },
              },
            },
            orderBy: { updatedAt: 'desc' },
          },
          shareRules: {
            include: {
              artistProfile: {
                include: {
                  user: {
                    select: {
                      id: true,
                      email: true,
                      nickname: true,
                      walletAddress: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.settlement.findMany({
        where: {
          agencyId: { in: scopedAgencyIds },
          ...(filters.settlementStatus
            ? { status: filters.settlementStatus }
            : {}),
        },
        include: {
          agency: true,
          payouts: {
            orderBy: { createdAt: 'asc' },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    const formattedGroups = groups.map((group) => {
      const completedPayments = group.series.flatMap((series) =>
        series.episodes.flatMap((episode) => episode.payments),
      );
      const reads = group.series.reduce(
        (sum, series) =>
          sum +
          series.episodes.reduce(
            (episodeSum, episode) => episodeSum + episode.readHistory.length,
            0,
          ),
        0,
      );
      const revenueUsd = this.sumPaymentRevenue(completedPayments);
      const groupSettlements = settlements.filter(
        (settlement) => settlement.agencyId === group.agencyId,
      );

      return {
        id: group.id,
        name: group.name,
        agency: group.agency
          ? {
              id: group.agency.id,
              name: group.agency.name,
              agencyShareBps: group.agency.agencyShareBps,
            }
          : null,
        memberCount: group.members.length,
        seriesCount: group.series.length,
        episodeCount: group.series.reduce(
          (sum, series) => sum + series.episodes.length,
          0,
        ),
        purchases: completedPayments.length,
        reads,
        favorites: group.series.reduce(
          (sum, series) => sum + series.favorites.length,
          0,
        ),
        revenueUsd: revenueUsd.toFixed(2),
        pendingSettlementCount: groupSettlements.filter(
          (settlement) => settlement.status === 'PENDING',
        ).length,
        artists: group.members.map((artist) => {
          const artistRules = group.shareRules.filter(
            (rule) => rule.artistProfileId === artist.id,
          );
          return {
            id: artist.id,
            penName: artist.penName,
            email: artist.user.email,
            nickname: artist.user.nickname,
            walletAddress: artist.user.walletAddress,
            shareBps:
              artistRules.length > 0
                ? artistRules.reduce((sum, rule) => sum + rule.shareBps, 0)
                : Math.floor(10000 / Math.max(group.members.length, 1)),
            seriesCount: group.series.length,
            reads,
            purchases: completedPayments.length,
            revenueUsd: revenueUsd.toFixed(2),
          };
        }),
        series: group.series.map((series) => ({
          id: series.id,
          title: series.title,
          status: series.status,
          genres: series.genres.map((genre) => genre.name),
          episodeCount: series.episodes.length,
          purchases: series.episodes.reduce(
            (sum, episode) => sum + episode.payments.length,
            0,
          ),
          reads: series.episodes.reduce(
            (sum, episode) => sum + episode.readHistory.length,
            0,
          ),
          favorites: series.favorites.length,
          revenueUsd: this.sumPaymentRevenue(
            series.episodes.flatMap((episode) => episode.payments),
          ).toFixed(2),
          updatedAt: series.updatedAt,
        })),
      };
    });

    const formattedSettlements = settlements.map((settlement) => ({
      id: settlement.id,
      agencyId: settlement.agencyId,
      agencyName: settlement.agency?.name ?? 'Unassigned agency',
      periodStart: settlement.periodStart,
      periodEnd: settlement.periodEnd,
      status: settlement.status,
      totalRevenue: settlement.totalRevenue.toFixed(2),
      platformFee: settlement.platformFee.toFixed(2),
      agencyPayout: settlement.agencyPayout.toFixed(2),
      artistPayout: settlement.artistPayout.toFixed(2),
      approvedAt: settlement.approvedAt,
      rejectedAt: settlement.rejectedAt,
      rejectionReason: settlement.rejectionReason,
      failureReason: settlement.failureReason,
      settledAt: settlement.settledAt,
      solanaTxSig: settlement.solanaTxSig,
      payouts: settlement.payouts.map((payout) => ({
        id: payout.id,
        recipientType: payout.recipientType,
        status: payout.status,
        shareBps: payout.shareBps,
        amountUsd: payout.amountUsd.toFixed(2),
        amountKtn: payout.amountKtn?.toFixed(8) ?? null,
        walletAddress: payout.walletAddress,
        paidAt: payout.paidAt,
        failureReason: payout.failureReason,
        solanaTxSig: payout.solanaTxSig,
      })),
    }));

    return {
      agencies: agencies.map((agency) => ({
        id: agency.id,
        name: agency.name,
        walletAddress: agency.walletAddress,
        ktnBalance: agency.ktnBalance.toFixed(8),
        agencyShareBps: agency.agencyShareBps,
        artistGroupsCount: agency.artistGroups.length,
      })),
      filters: {
        agencyId: agencyId ?? null,
        groupId: filters.groupId ?? null,
        q: query ?? null,
        settlementStatus: filters.settlementStatus ?? null,
      },
      summary: {
        artistGroupsCount: formattedGroups.length,
        artistCount: formattedGroups.reduce(
          (sum, group) => sum + group.memberCount,
          0,
        ),
        seriesCount: formattedGroups.reduce(
          (sum, group) => sum + group.seriesCount,
          0,
        ),
        reads: formattedGroups.reduce((sum, group) => sum + group.reads, 0),
        purchases: formattedGroups.reduce(
          (sum, group) => sum + group.purchases,
          0,
        ),
        revenueUsd: formattedGroups
          .reduce(
            (sum, group) => sum.plus(new Prisma.Decimal(group.revenueUsd)),
            new Prisma.Decimal(0),
          )
          .toFixed(2),
        pendingSettlements: formattedSettlements.filter(
          (settlement) => settlement.status === 'PENDING',
        ).length,
        approvedSettlements: formattedSettlements.filter((settlement) =>
          ['APPROVED', 'EXECUTING'].includes(settlement.status),
        ).length,
        failedSettlements: formattedSettlements.filter(
          (settlement) => settlement.status === 'FAILED',
        ).length,
      },
      artistGroups: formattedGroups.sort(
        (a, b) =>
          Number(b.revenueUsd) - Number(a.revenueUsd) || b.reads - a.reads,
      ),
      artists: formattedGroups
        .flatMap((group) =>
          group.artists.map((artist) => ({
            ...artist,
            groupId: group.id,
            groupName: group.name,
            agencyName: group.agency?.name ?? 'Unassigned agency',
          })),
        )
        .sort((a, b) => Number(b.revenueUsd) - Number(a.revenueUsd)),
      settlements: {
        pendingQueue: formattedSettlements.filter(
          (settlement) => settlement.status === 'PENDING',
        ),
        recent: formattedSettlements,
      },
    };
  }

  private normalizeAgencyId(
    requestedAgencyId: string | undefined,
    agencyIds: string[],
  ) {
    if (!requestedAgencyId) return undefined;
    if (!agencyIds.includes(requestedAgencyId)) {
      throw new ForbiddenException(
        'Agency admin cannot access this agency scope.',
      );
    }
    return requestedAgencyId;
  }

  private async getAgencyAdminAgencyIds(user: AuthenticatedUser) {
    if (user.role !== 'AGENCY_ADMIN') {
      throw new ForbiddenException(
        'Agency workbench access requires AGENCY_ADMIN role.',
      );
    }

    const assignments = await this.prisma.agencyAdmin.findMany({
      where: { userId: user.id },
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

  private sumPaymentRevenue(
    payments: Array<{
      amount: Prisma.Decimal;
      ktnExchangeRate: Prisma.Decimal | null;
      method: string;
    }>,
  ) {
    return payments.reduce((sum, payment) => {
      if (payment.method === 'KTN' && payment.ktnExchangeRate) {
        return sum.plus(payment.amount.mul(payment.ktnExchangeRate));
      }

      return sum.plus(payment.amount);
    }, new Prisma.Decimal(0));
  }
}
