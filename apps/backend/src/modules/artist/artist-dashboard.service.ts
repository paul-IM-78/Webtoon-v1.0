import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type ArtistProfile } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';

type ArtistContext = ArtistProfile & {
  groups: Array<{
    id: string;
    name: string;
  }>;
};

@Injectable()
export class ArtistDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSeries(user: AuthenticatedUser) {
    const artist = await this.getArtistContext(user);
    const groupIds = artist.groups.map((group) => group.id);

    const series = await this.prisma.series.findMany({
      where: { artistGroupId: { in: groupIds } },
      include: {
        artistGroup: true,
        genres: true,
        episodes: {
          orderBy: { episodeNumber: 'asc' },
          include: {
            payments: {
              where: { status: 'COMPLETED' },
              select: { id: true, amount: true, ktnExchangeRate: true, method: true },
            },
            readHistory: { select: { id: true } },
          },
        },
        favorites: { select: { id: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return {
      artist: this.formatArtist(artist),
      series: series.map((item) => {
        const completedPayments = item.episodes.flatMap((episode) => episode.payments);
        return {
          id: item.id,
          title: item.title,
          description: item.description,
          coverImageUrl: item.coverImageUrl,
          status: item.status,
          originalLang: item.originalLang,
          artistGroup: {
            id: item.artistGroup.id,
            name: item.artistGroup.name,
          },
          genres: item.genres.map((genre) => genre.name),
          episodeCount: item.episodes.length,
          paidEpisodeCount: item.episodes.filter((episode) => episode.accessType === 'PAID').length,
          purchases: completedPayments.length,
          reads: item.episodes.reduce((sum, episode) => sum + episode.readHistory.length, 0),
          favorites: item.favorites.length,
          revenueUsd: this.sumPaymentRevenue(completedPayments).toFixed(2),
          updatedAt: item.updatedAt,
        };
      }),
    };
  }

  async getAnalytics(user: AuthenticatedUser) {
    const artist = await this.getArtistContext(user);
    const groupIds = artist.groups.map((group) => group.id);

    const [series, episodePerformance, payments] = await Promise.all([
      this.prisma.series.findMany({
        where: { artistGroupId: { in: groupIds } },
        include: {
          episodes: true,
          favorites: { select: { id: true } },
        },
      }),
      this.prisma.episode.findMany({
        where: { series: { artistGroupId: { in: groupIds } } },
        include: {
          series: { select: { id: true, title: true } },
          payments: {
            where: { status: 'COMPLETED' },
            select: { id: true, amount: true, ktnExchangeRate: true, method: true },
          },
          readHistory: { select: { id: true } },
        },
        orderBy: [{ seriesId: 'asc' }, { episodeNumber: 'asc' }],
      }),
      this.prisma.payment.findMany({
        where: {
          status: 'COMPLETED',
          episode: { series: { artistGroupId: { in: groupIds } } },
        },
        select: { id: true, amount: true, ktnExchangeRate: true, method: true },
      }),
    ]);

    const topEpisodes = episodePerformance
      .map((episode) => ({
        id: episode.id,
        seriesId: episode.seriesId,
        seriesTitle: episode.series.title,
        episodeNumber: episode.episodeNumber,
        title: episode.title,
        purchases: episode.payments.length,
        reads: episode.readHistory.length,
        revenueUsd: this.sumPaymentRevenue(episode.payments).toFixed(2),
      }))
      .sort((a, b) => b.purchases - a.purchases || b.reads - a.reads)
      .slice(0, 10);

    const statusDistribution = series.reduce<Record<string, number>>((acc, item) => {
      acc[item.status] = (acc[item.status] ?? 0) + 1;
      return acc;
    }, {});

    return {
      artist: this.formatArtist(artist),
      overview: {
        seriesCount: series.length,
        episodeCount: series.reduce((sum, item) => sum + item.episodes.length, 0),
        paidEpisodeCount: series.reduce(
          (sum, item) =>
            sum + item.episodes.filter((episode) => episode.accessType === 'PAID').length,
          0,
        ),
        purchases: payments.length,
        reads: episodePerformance.reduce((sum, episode) => sum + episode.readHistory.length, 0),
        favorites: series.reduce((sum, item) => sum + item.favorites.length, 0),
        revenueUsd: this.sumPaymentRevenue(payments).toFixed(2),
        statusDistribution,
      },
      topEpisodes,
      contentTasks: {
        draftSeries: series.filter((item) => item.status === 'DRAFT').length,
        missingCoverImages: series.filter((item) => !item.coverImageUrl).length,
        missingDescriptions: series.filter((item) => !item.description).length,
        unpublishedEpisodes: episodePerformance.filter((episode) => !episode.publishedAt).length,
      },
    };
  }

  async getSettlements(user: AuthenticatedUser) {
    const artist = await this.getArtistContext(user);
    const payouts = await this.prisma.settlementPayout.findMany({
      where: {
        recipientType: 'ARTIST',
        artistProfileId: artist.id,
      },
      include: {
        settlement: {
          select: {
            id: true,
            periodStart: true,
            periodEnd: true,
            status: true,
            totalRevenue: true,
            settledAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const pendingUsd = payouts
      .filter((payout) => payout.status === 'PENDING')
      .reduce((sum, payout) => sum.plus(payout.amountUsd), new Prisma.Decimal(0));
    const paidUsd = payouts
      .filter((payout) => payout.status === 'PAID')
      .reduce((sum, payout) => sum.plus(payout.amountUsd), new Prisma.Decimal(0));
    const failedUsd = payouts
      .filter((payout) => payout.status === 'FAILED')
      .reduce((sum, payout) => sum.plus(payout.amountUsd), new Prisma.Decimal(0));

    return {
      artist: this.formatArtist(artist),
      summary: {
        pendingPayouts: payouts.filter((payout) => payout.status === 'PENDING').length,
        paidPayouts: payouts.filter((payout) => payout.status === 'PAID').length,
        failedPayouts: payouts.filter((payout) => payout.status === 'FAILED').length,
        pendingUsd: pendingUsd.toFixed(2),
        paidUsd: paidUsd.toFixed(2),
        failedUsd: failedUsd.toFixed(2),
      },
      payouts: payouts.map((payout) => ({
        id: payout.id,
        settlementId: payout.settlementId,
        status: payout.status,
        shareBps: payout.shareBps,
        amountUsd: payout.amountUsd.toFixed(2),
        amountKtn: payout.amountKtn?.toFixed(8) ?? null,
        paidAt: payout.paidAt,
        failureReason: payout.failureReason,
        settlement: {
          ...payout.settlement,
          totalRevenue: payout.settlement.totalRevenue.toFixed(2),
        },
      })),
    };
  }

  async getWorkbench(user: AuthenticatedUser) {
    const artist = await this.getArtistContext(user);
    const groupIds = artist.groups.map((group) => group.id);

    const [series, payouts] = await Promise.all([
      this.prisma.series.findMany({
        where: { artistGroupId: { in: groupIds } },
        include: {
          artistGroup: true,
          genres: true,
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
                  createdAt: true,
                },
              },
              readHistory: { select: { id: true } },
              images: { select: { id: true } },
            },
          },
          favorites: { select: { id: true } },
        },
        orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
      }),
      this.prisma.settlementPayout.findMany({
        where: {
          recipientType: 'ARTIST',
          artistProfileId: artist.id,
        },
        include: {
          settlement: {
            select: {
              id: true,
              periodStart: true,
              periodEnd: true,
              status: true,
              totalRevenue: true,
              settledAt: true,
              solanaTxSig: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    const episodePerformance = series
      .flatMap((item) =>
        item.episodes.map((episode) => ({
          id: episode.id,
          seriesId: item.id,
          seriesTitle: item.title,
          episodeNumber: episode.episodeNumber,
          title: episode.title,
          accessType: episode.accessType,
          publishedAt: episode.publishedAt,
          imageCount: episode.images.length,
          purchases: episode.payments.length,
          reads: episode.readHistory.length,
          revenueUsd: this.sumPaymentRevenue(episode.payments).toFixed(2),
        })),
      )
      .sort((a, b) => b.purchases - a.purchases || b.reads - a.reads);

    const taskSeries = series.map((item) => ({
      id: item.id,
      title: item.title,
      status: item.status,
      description: item.description,
      coverImageUrl: item.coverImageUrl,
      artistGroup: {
        id: item.artistGroup.id,
        name: item.artistGroup.name,
      },
      genres: item.genres.map((genre) => genre.name),
      episodeCount: item.episodes.length,
      paidEpisodeCount: item.episodes.filter((episode) => episode.accessType === 'PAID').length,
      purchases: item.episodes.reduce((sum, episode) => sum + episode.payments.length, 0),
      reads: item.episodes.reduce((sum, episode) => sum + episode.readHistory.length, 0),
      favorites: item.favorites.length,
      revenueUsd: this.sumPaymentRevenue(item.episodes.flatMap((episode) => episode.payments)).toFixed(2),
      updatedAt: item.updatedAt,
      episodes: item.episodes.map((episode) => ({
        id: episode.id,
        episodeNumber: episode.episodeNumber,
        title: episode.title,
        accessType: episode.accessType,
        publishedAt: episode.publishedAt,
        imageCount: episode.images.length,
        purchases: episode.payments.length,
        reads: episode.readHistory.length,
        revenueUsd: this.sumPaymentRevenue(episode.payments).toFixed(2),
      })),
    }));

    return {
      artist: this.formatArtist(artist),
      series: taskSeries,
      tasks: {
        draftSeries: taskSeries.filter((item) => item.status === 'DRAFT'),
        missingMetadata: taskSeries.filter(
          (item) => !item.coverImageUrl || !item.description,
        ),
        unpublishedEpisodes: taskSeries.flatMap((item) =>
          item.episodes
            .filter((episode) => !episode.publishedAt)
            .map((episode) => ({
              ...episode,
              seriesId: item.id,
              seriesTitle: item.title,
            })),
        ),
      },
      episodePerformance,
      settlements: {
        summary: {
          pendingPayouts: payouts.filter((payout) => payout.status === 'PENDING').length,
          paidPayouts: payouts.filter((payout) => payout.status === 'PAID').length,
          failedPayouts: payouts.filter((payout) => payout.status === 'FAILED').length,
          pendingUsd: payouts
            .filter((payout) => payout.status === 'PENDING')
            .reduce((sum, payout) => sum.plus(payout.amountUsd), new Prisma.Decimal(0))
            .toFixed(2),
          paidUsd: payouts
            .filter((payout) => payout.status === 'PAID')
            .reduce((sum, payout) => sum.plus(payout.amountUsd), new Prisma.Decimal(0))
            .toFixed(2),
          failedUsd: payouts
            .filter((payout) => payout.status === 'FAILED')
            .reduce((sum, payout) => sum.plus(payout.amountUsd), new Prisma.Decimal(0))
            .toFixed(2),
        },
        payouts: payouts.map((payout) => ({
          id: payout.id,
          settlementId: payout.settlementId,
          status: payout.status,
          shareBps: payout.shareBps,
          amountUsd: payout.amountUsd.toFixed(2),
          amountKtn: payout.amountKtn?.toFixed(8) ?? null,
          paidAt: payout.paidAt,
          failureReason: payout.failureReason,
          solanaTxSig: payout.solanaTxSig,
          settlement: {
            ...payout.settlement,
            totalRevenue: payout.settlement.totalRevenue.toFixed(2),
          },
        })),
      },
    };
  }

  private async getArtistContext(user: AuthenticatedUser): Promise<ArtistContext> {
    if (user.role !== 'ARTIST') {
      throw new ForbiddenException('Artist dashboard access requires ARTIST role.');
    }

    const artist = await this.prisma.artistProfile.findUnique({
      where: { userId: user.id },
      include: {
        groups: {
          select: { id: true, name: true },
        },
      },
    });

    if (!artist) {
      throw new NotFoundException('Artist profile was not found for this user.');
    }

    if (artist.groups.length === 0) {
      throw new NotFoundException('Artist profile is not assigned to any artist group.');
    }

    return artist;
  }

  private formatArtist(artist: ArtistContext) {
    return {
      id: artist.id,
      penName: artist.penName,
      bio: artist.bio,
      groups: artist.groups,
    };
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
