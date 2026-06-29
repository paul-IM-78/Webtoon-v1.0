import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

type SeriesWithMeta = Prisma.SeriesGetPayload<{
  include: {
    artistGroup: true;
    genres: true;
    episodes: {
      select: {
        id: true;
        episodeNumber: true;
        title: true;
        accessType: true;
        publishedAt: true;
      };
    };
  };
}>;

function compactCount(value: bigint | number | null | undefined): string {
  const count = Number(value ?? 0);

  if (count >= 1_000_000_000) return `${(count / 1_000_000_000).toFixed(1)}B`;
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;

  return String(count);
}

@Injectable()
export class LibraryService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        nickname: true,
        avatarUrl: true,
        walletAddress: true,
        ktnBalance: true,
        preferredLang: true,
        createdAt: true,
        _count: {
          select: {
            favorites: true,
            payments: true,
            readHistory: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`사용자를 찾을 수 없습니다: ${userId}`);
    }

    const completedPurchaseCount = await this.prisma.payment.count({
      where: { userId, status: 'COMPLETED' },
    });

    return {
      profile: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl,
        walletAddress: user.walletAddress,
        ktnBalance: user.ktnBalance.toString(),
        preferredLang: user.preferredLang,
        createdAt: user.createdAt,
      },
      stats: {
        favorites: user._count.favorites,
        purchases: completedPurchaseCount,
        readHistory: user._count.readHistory,
      },
    };
  }

  async getFavorites(userId: string) {
    await this.ensureUser(userId);

    const favorites = await this.prisma.favorite.findMany({
      where: { userId },
      include: {
        series: {
          include: {
            artistGroup: true,
            genres: true,
            episodes: {
              select: {
                id: true,
                episodeNumber: true,
                title: true,
                accessType: true,
                publishedAt: true,
              },
              orderBy: { episodeNumber: 'desc' },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return favorites.map((favorite) => ({
      id: favorite.id,
      createdAt: favorite.createdAt,
      series: this.formatSeries(favorite.series),
    }));
  }

  async addFavorite(userId: string, seriesId: string) {
    await this.ensureUser(userId);
    await this.ensureSeries(seriesId);

    const favorite = await this.prisma.favorite.upsert({
      where: { userId_seriesId: { userId, seriesId } },
      create: { userId, seriesId },
      update: {},
      include: {
        series: {
          include: {
            artistGroup: true,
            genres: true,
            episodes: {
              select: {
                id: true,
                episodeNumber: true,
                title: true,
                accessType: true,
                publishedAt: true,
              },
              orderBy: { episodeNumber: 'desc' },
            },
          },
        },
      },
    });

    return {
      id: favorite.id,
      createdAt: favorite.createdAt,
      series: this.formatSeries(favorite.series),
    };
  }

  async removeFavorite(userId: string, seriesId: string) {
    const favorite = await this.prisma.favorite.findUnique({
      where: { userId_seriesId: { userId, seriesId } },
    });

    if (!favorite) {
      return { removed: false };
    }

    await this.prisma.favorite.delete({
      where: { id: favorite.id },
    });

    return { removed: true };
  }

  async getPurchasedEpisodes(userId: string) {
    await this.ensureUser(userId);

    const payments = await this.prisma.payment.findMany({
      where: { userId, status: 'COMPLETED' },
      include: {
        episode: {
          include: {
            series: {
              include: {
                artistGroup: true,
                genres: true,
                episodes: {
                  select: {
                    id: true,
                    episodeNumber: true,
                    title: true,
                    accessType: true,
                    publishedAt: true,
                  },
                  orderBy: { episodeNumber: 'desc' },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return payments.map((payment) => ({
      id: payment.id,
      method: payment.method,
      amount: payment.amount.toString(),
      purchasedAt: payment.createdAt,
      episode: {
        id: payment.episode.id,
        title: payment.episode.title,
        episodeNumber: payment.episode.episodeNumber,
        accessType: payment.episode.accessType,
      },
      series: this.formatSeries(payment.episode.series),
    }));
  }

  async getReadHistory(userId: string) {
    await this.ensureUser(userId);

    const history = await this.prisma.readHistory.findMany({
      where: { userId },
      include: {
        episode: {
          include: {
            series: {
              include: {
                artistGroup: true,
                genres: true,
                episodes: {
                  select: {
                    id: true,
                    episodeNumber: true,
                    title: true,
                    accessType: true,
                    publishedAt: true,
                  },
                  orderBy: { episodeNumber: 'desc' },
                },
              },
            },
          },
        },
      },
      orderBy: { readAt: 'desc' },
    });

    return history.map((item) => ({
      id: item.id,
      readAt: item.readAt,
      scrollPosition: item.scrollPosition,
      episode: {
        id: item.episode.id,
        title: item.episode.title,
        episodeNumber: item.episode.episodeNumber,
        accessType: item.episode.accessType,
      },
      series: this.formatSeries(item.episode.series),
    }));
  }

  async getRecommendations(userId: string, limit = 6) {
    await this.ensureUser(userId);

    const take = Math.min(Math.max(limit, 1), 20);
    const [favorites, history, purchases] = await Promise.all([
      this.prisma.favorite.findMany({
        where: { userId },
        include: {
          series: {
            include: {
              artistGroup: true,
              genres: true,
              episodes: {
                select: {
                  id: true,
                  episodeNumber: true,
                  title: true,
                  accessType: true,
                  publishedAt: true,
                },
                orderBy: { episodeNumber: 'desc' },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.readHistory.findMany({
        where: { userId },
        include: {
          episode: {
            include: {
              series: {
                include: {
                  artistGroup: true,
                  genres: true,
                  episodes: {
                    select: {
                      id: true,
                      episodeNumber: true,
                      title: true,
                      accessType: true,
                      publishedAt: true,
                    },
                    orderBy: { episodeNumber: 'desc' },
                  },
                },
              },
            },
          },
        },
        orderBy: { readAt: 'desc' },
        take: 20,
      }),
      this.prisma.payment.findMany({
        where: { userId, status: 'COMPLETED' },
        include: {
          episode: {
            include: {
              series: {
                include: {
                  artistGroup: true,
                  genres: true,
                  episodes: {
                    select: {
                      id: true,
                      episodeNumber: true,
                      title: true,
                      accessType: true,
                      publishedAt: true,
                    },
                    orderBy: { episodeNumber: 'desc' },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    const interactedSeriesIds = new Set<string>();
    const genreWeights = new Map<string, number>();
    const groupWeights = new Map<string, number>();

    const addPreference = (series: SeriesWithMeta, weight: number) => {
      interactedSeriesIds.add(series.id);
      groupWeights.set(
        series.artistGroupId,
        (groupWeights.get(series.artistGroupId) ?? 0) + weight,
      );

      for (const genre of series.genres) {
        genreWeights.set(genre.name, (genreWeights.get(genre.name) ?? 0) + weight);
      }
    };

    favorites.forEach((item) => addPreference(item.series, 3));
    history.forEach((item) => addPreference(item.episode.series, 2));
    purchases.forEach((item) => addPreference(item.episode.series, 4));

    const preferredGenres = [...genreWeights.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
    const preferredGroupIds = [...groupWeights.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id);

    const where: Prisma.SeriesWhereInput = {
      id: { notIn: [...interactedSeriesIds] },
      status: { not: 'DRAFT' },
    };

    if (preferredGenres.length > 0 || preferredGroupIds.length > 0) {
      where.OR = [
        ...(preferredGenres.length > 0
          ? [{ genres: { some: { name: { in: preferredGenres } } } }]
          : []),
        ...(preferredGroupIds.length > 0
          ? [{ artistGroupId: { in: preferredGroupIds } }]
          : []),
      ];
    }

    const personalized = await this.prisma.series.findMany({
      where,
      include: {
        artistGroup: true,
        genres: true,
        episodes: {
          select: {
            id: true,
            episodeNumber: true,
            title: true,
            accessType: true,
            publishedAt: true,
          },
          orderBy: { episodeNumber: 'desc' },
        },
      },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      take: take * 3,
    });

    const scored = personalized
      .map((series) => {
        const genreScore = series.genres.reduce(
          (sum, genre) => sum + (genreWeights.get(genre.name) ?? 0),
          0,
        );
        const groupScore = groupWeights.get(series.artistGroupId) ?? 0;
        const score = genreScore + groupScore;
        const matchedGenre = series.genres.find((genre) =>
          genreWeights.has(genre.name),
        );
        const reason = matchedGenre
          ? `Because you read ${matchedGenre.name}`
          : groupScore > 0
            ? `More from ${series.artistGroup.name}`
            : 'Popular with readers';

        return { series, score, reason };
      })
      .sort((a, b) => b.score - a.score || b.series.updatedAt.getTime() - a.series.updatedAt.getTime())
      .slice(0, take);

    if (scored.length < take) {
      const existingIds = new Set([
        ...interactedSeriesIds,
        ...scored.map((item) => item.series.id),
      ]);
      const fallback = await this.prisma.series.findMany({
        where: {
          id: { notIn: [...existingIds] },
          status: { not: 'DRAFT' },
        },
        include: {
          artistGroup: true,
          genres: true,
          episodes: {
            select: {
              id: true,
              episodeNumber: true,
              title: true,
              accessType: true,
              publishedAt: true,
            },
            orderBy: { episodeNumber: 'desc' },
          },
        },
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
        take: take - scored.length,
      });

      scored.push(
        ...fallback.map((series) => ({
          series,
          score: 0,
          reason: 'Popular with readers',
        })),
      );
    }

    return scored.map(({ series, reason, score }) => {
      const formatted = this.formatSeries(series);
      return {
        id: formatted.id,
        title: formatted.title,
        author: formatted.author,
        thumbnail: formatted.coverImageUrl,
        genre: formatted.genres[0] ?? 'General',
        genres: formatted.genres,
        status: formatted.status,
        viewCount: formatted.viewCount,
        likeCount: formatted.likeCount,
        favoriteCount: formatted.favoriteCount,
        ratingAverage: formatted.ratingAverage,
        ratingCount: formatted.ratingCount,
        views: formatted.views,
        rating: formatted.ratingAverage,
        slug: formatted.slug,
        shortDescription: formatted.shortDescription,
        bannerImageUrl: formatted.bannerImageUrl,
        ageRating: formatted.ageRating,
        updateDay: formatted.updateDay,
        isFeatured: formatted.isFeatured,
        isWaitFree: formatted.isWaitFree,
        seoTitle: formatted.seoTitle,
        seoDescription: formatted.seoDescription,
        reason,
        score,
        latestEpisode: formatted.latestEpisode,
      };
    });
  }

  private async ensureUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException(`사용자를 찾을 수 없습니다: ${userId}`);
    }
  }

  private async ensureSeries(seriesId: string) {
    const series = await this.prisma.series.findUnique({
      where: { id: seriesId },
      select: { id: true },
    });

    if (!series) {
      throw new NotFoundException(`작품을 찾을 수 없습니다: ${seriesId}`);
    }
  }

  private formatSeries(series: SeriesWithMeta) {
    const latestEpisode = series.episodes[0] ?? null;

    return {
      id: series.id,
      slug: series.slug,
      title: series.title,
      description: series.description,
      shortDescription: series.shortDescription,
      coverImageUrl: series.coverImageUrl,
      bannerImageUrl: series.bannerImageUrl,
      ageRating: series.ageRating,
      updateDay: series.updateDay,
      viewCount: series.viewCount.toString(),
      likeCount: series.likeCount,
      favoriteCount: series.favoriteCount,
      ratingAverage: Number(series.ratingAverage ?? 0),
      ratingCount: series.ratingCount,
      isFeatured: series.isFeatured,
      isWaitFree: series.isWaitFree,
      seoTitle: series.seoTitle,
      seoDescription: series.seoDescription,
      views: compactCount(series.viewCount),
      status: series.status,
      author: series.artistGroup.name,
      genres: series.genres.map((genre) => genre.name),
      episodeCount: series.episodes.length,
      latestEpisode,
      updatedAt: series.updatedAt,
    };
  }
}
