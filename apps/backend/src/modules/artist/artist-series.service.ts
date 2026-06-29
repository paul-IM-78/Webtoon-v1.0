import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Language, Prisma, type ArtistProfile } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import type {
  CreateArtistSeriesDto,
  UpdateArtistSeriesDto,
} from './dto/artist-series.dto.js';

type ArtistContext = ArtistProfile & {
  groups: Array<{
    id: string;
    name: string;
  }>;
};

const artistSeriesInclude = {
  artistGroup: {
    select: {
      id: true,
      name: true,
    },
  },
  genres: {
    select: {
      id: true,
      name: true,
    },
    orderBy: {
      name: 'asc',
    },
  },
  _count: {
    select: {
      episodes: true,
    },
  },
} satisfies Prisma.SeriesInclude;

type ArtistSeriesRecord = Prisma.SeriesGetPayload<{
  include: typeof artistSeriesInclude;
}>;

@Injectable()
export class ArtistSeriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: AuthenticatedUser) {
    const artist = await this.getArtistContext(user);
    const groupIds = artist.groups.map((group) => group.id);

    const series = await this.prisma.series.findMany({
      where: { artistGroupId: { in: groupIds } },
      include: artistSeriesInclude,
      orderBy: [{ updatedAt: 'desc' }],
    });

    return {
      artist: this.formatArtist(artist),
      series: series.map((item) => this.formatSeries(item)),
    };
  }

  async create(user: AuthenticatedUser, payload: CreateArtistSeriesDto) {
    const artist = await this.getArtistContext(user);
    const artistGroupId = this.resolveArtistGroupId(
      artist,
      payload.artistGroupId,
    );
    const title = this.requiredText(payload.title, 'title');
    const coverImageUrl = this.optionalText(payload.coverImageUrl);
    const bannerImageUrl =
      this.optionalText(payload.bannerImageUrl) ?? coverImageUrl;
    const genreNames = this.normalizeGenres(payload.genres);
    const slug = await this.makeUniqueSlug(payload.slug ?? title);

    const series = await this.prisma.series.create({
      data: {
        slug,
        title,
        shortDescription: this.optionalText(payload.shortDescription),
        description: this.optionalText(payload.description),
        coverImageUrl,
        bannerImageUrl,
        originalLang: payload.originalLang,
        updateDay: payload.updateDay ?? null,
        ageRating: this.optionalText(payload.ageRating),
        isWaitFree: payload.isWaitFree ?? false,
        seoTitle: this.optionalText(payload.seoTitle),
        seoDescription: this.optionalText(payload.seoDescription),
        status: 'DRAFT',
        isFeatured: false,
        artistGroupId,
        ...(genreNames.length
          ? { genres: { connectOrCreate: this.genreConnectors(genreNames) } }
          : {}),
      },
      include: artistSeriesInclude,
    });

    return this.formatSeries(series);
  }

  async getOne(user: AuthenticatedUser, seriesId: string) {
    const artist = await this.getArtistContext(user);
    const series = await this.getOwnedSeries(artist, seriesId);
    return this.formatSeries(series);
  }

  async update(
    user: AuthenticatedUser,
    seriesId: string,
    payload: UpdateArtistSeriesDto,
  ) {
    const artist = await this.getArtistContext(user);
    await this.getOwnedSeries(artist, seriesId);

    const data: Prisma.SeriesUpdateInput = {};

    if (payload.title !== undefined) {
      data.title = this.requiredText(payload.title, 'title');
    }

    if (payload.slug !== undefined && payload.slug !== null) {
      data.slug = await this.makeUniqueSlug(payload.slug, seriesId);
    }

    if (payload.shortDescription !== undefined) {
      data.shortDescription = this.optionalText(payload.shortDescription);
    }

    if (payload.description !== undefined) {
      data.description = this.optionalText(payload.description);
    }

    if (payload.coverImageUrl !== undefined) {
      data.coverImageUrl = this.optionalText(payload.coverImageUrl);
    }

    if (payload.bannerImageUrl !== undefined) {
      data.bannerImageUrl = this.optionalText(payload.bannerImageUrl);
    }

    if (payload.originalLang !== undefined) {
      data.originalLang = payload.originalLang;
    }

    if (payload.updateDay !== undefined) {
      data.updateDay = payload.updateDay;
    }

    if (payload.ageRating !== undefined) {
      data.ageRating = this.optionalText(payload.ageRating);
    }

    if (payload.isWaitFree !== undefined) {
      data.isWaitFree = payload.isWaitFree;
    }

    if (payload.seoTitle !== undefined) {
      data.seoTitle = this.optionalText(payload.seoTitle);
    }

    if (payload.seoDescription !== undefined) {
      data.seoDescription = this.optionalText(payload.seoDescription);
    }

    if (payload.genres !== undefined) {
      const genreNames = this.normalizeGenres(payload.genres);
      data.genres = {
        set: [],
        ...(genreNames.length
          ? { connectOrCreate: this.genreConnectors(genreNames) }
          : {}),
      };
    }

    const series = await this.prisma.series.update({
      where: { id: seriesId },
      data,
      include: artistSeriesInclude,
    });

    return this.formatSeries(series);
  }

  private async getArtistContext(user: AuthenticatedUser): Promise<ArtistContext> {
    if (user.role !== 'ARTIST') {
      throw new ForbiddenException('Artist series access requires ARTIST role.');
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
      throw new NotFoundException(
        'Artist profile is not assigned to any artist group.',
      );
    }

    return artist;
  }

  private async getOwnedSeries(artist: ArtistContext, seriesId: string) {
    const series = await this.prisma.series.findFirst({
      where: {
        id: seriesId,
        artistGroupId: { in: artist.groups.map((group) => group.id) },
      },
      include: artistSeriesInclude,
    });

    if (!series) {
      throw new NotFoundException('Series was not found in this artist scope.');
    }

    return series;
  }

  private resolveArtistGroupId(artist: ArtistContext, requestedId?: string) {
    const allowedGroupIds = new Set(artist.groups.map((group) => group.id));
    const selectedId = requestedId?.trim() || artist.groups[0]?.id;

    if (!selectedId) {
      throw new NotFoundException(
        'Artist profile is not assigned to any artist group.',
      );
    }

    if (!allowedGroupIds.has(selectedId)) {
      throw new ForbiddenException(
        'Artists can only create series in their assigned artist groups.',
      );
    }

    return selectedId;
  }

  private requiredText(value: string, fieldName: string) {
    const text = value.trim();
    if (!text) {
      throw new BadRequestException(`${fieldName} is required.`);
    }
    return text;
  }

  private optionalText(value?: string | null) {
    const text = value?.trim();
    return text ? text : null;
  }

  private normalizeGenres(genres?: string[]) {
    if (!genres) return [];

    return [...new Set(genres.map((genre) => genre.trim()).filter(Boolean))];
  }

  private genreConnectors(genres: string[]) {
    return genres.map((name) => ({
      where: { name },
      create: { name },
    }));
  }

  private async makeUniqueSlug(rawValue: string, excludeSeriesId?: string) {
    const baseSlug = this.slugify(rawValue);
    let candidate = baseSlug;
    let suffix = 2;

    while (await this.slugExists(candidate, excludeSeriesId)) {
      candidate = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }

  private slugify(value: string) {
    const slug = value
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72);

    return slug || 'series';
  }

  private async slugExists(slug: string, excludeSeriesId?: string) {
    const existing = await this.prisma.series.findUnique({
      where: { slug },
      select: { id: true },
    });

    return Boolean(existing && existing.id !== excludeSeriesId);
  }

  private formatArtist(artist: ArtistContext) {
    return {
      id: artist.id,
      penName: artist.penName,
      bio: artist.bio,
      groups: artist.groups,
    };
  }

  private formatSeries(series: ArtistSeriesRecord) {
    return {
      id: series.id,
      slug: series.slug,
      title: series.title,
      shortDescription: series.shortDescription,
      description: series.description,
      coverImageUrl: series.coverImageUrl,
      bannerImageUrl: series.bannerImageUrl,
      ageRating: series.ageRating,
      updateDay: series.updateDay,
      originalLang: series.originalLang as Language,
      status: series.status,
      isWaitFree: series.isWaitFree,
      isFeatured: series.isFeatured,
      seoTitle: series.seoTitle,
      seoDescription: series.seoDescription,
      viewCount: series.viewCount.toString(),
      likeCount: series.likeCount,
      favoriteCount: series.favoriteCount,
      ratingAverage: Number(series.ratingAverage),
      ratingCount: series.ratingCount,
      artistGroup: series.artistGroup,
      genres: series.genres.map((genre) => genre.name),
      episodeCount: series._count.episodes,
      createdAt: series.createdAt,
      updatedAt: series.updatedAt,
    };
  }
}
