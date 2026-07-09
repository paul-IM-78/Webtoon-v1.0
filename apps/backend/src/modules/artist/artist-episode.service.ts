import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type ArtistProfile } from '@prisma/client';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import type {
  ArtistEpisodeImageDto,
  CreateArtistEpisodeDto,
  CreateEpisodeUploadIntentDto,
  RegisterEpisodeUploadedImageDto,
  RequestPublicationDto,
  UpdateArtistEpisodeDto,
} from './dto/artist-episode.dto.js';

type ArtistContext = ArtistProfile & {
  groups: Array<{
    id: string;
    name: string;
  }>;
};

const episodeInclude = {
  images: {
    orderBy: { sortOrder: 'asc' },
  },
} satisfies Prisma.EpisodeInclude;

type EpisodeRecord = Prisma.EpisodeGetPayload<{
  include: typeof episodeInclude;
}>;

const readinessKeys = [
  'title',
  'description',
  'coverImage',
  'genre',
  'updateDay',
  'episode',
  'episodeImages',
  'paidPricing',
] as const;

@Injectable()
export class ArtistEpisodeService {
  constructor(private readonly prisma: PrismaService) {}

  async listEpisodes(user: AuthenticatedUser, seriesId: string) {
    const artist = await this.getArtistContext(user);
    const series = await this.getOwnedSeries(artist, seriesId);
    const [episodes, publicationRequest] = await Promise.all([
      this.prisma.episode.findMany({
        where: { seriesId: series.id },
        include: episodeInclude,
        orderBy: { episodeNumber: 'asc' },
      }),
      this.prisma.seriesPublicationRequest.findFirst({
        where: { seriesId: series.id },
        include: publicationRequestInclude,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      series: this.formatSeriesSummary(series),
      readiness: await this.buildReadiness(series.id),
      publicationRequest: publicationRequest
        ? this.formatPublicationRequest(publicationRequest)
        : null,
      episodes: episodes.map((episode) => this.formatEpisode(episode)),
    };
  }

  async createEpisode(
    user: AuthenticatedUser,
    seriesId: string,
    payload: CreateArtistEpisodeDto,
  ) {
    const artist = await this.getArtistContext(user);
    const series = await this.getOwnedSeries(artist, seriesId);
    const prices = this.normalizePrices(payload.accessType, payload.priceFiat, payload.priceKtn);
    const publishedAt = this.parsePublishedAt(payload.publishedAt);
    const images = this.normalizeImages(payload.images ?? []);

    try {
      const episode = await this.prisma.episode.create({
        data: {
          seriesId: series.id,
          episodeNumber: payload.episodeNumber,
          title: this.requiredText(payload.title, 'title'),
          accessType: payload.accessType,
          priceFiat: prices.priceFiat,
          priceKtn: prices.priceKtn,
          imagePrefix: this.optionalText(payload.imagePrefix),
          publishedAt,
          ...(images.length ? { images: { create: images } } : {}),
        },
        include: episodeInclude,
      });

      return this.formatEpisode(episode);
    } catch (error) {
      if (this.isUniqueConstraint(error)) {
        throw new ConflictException('Episode number already exists for this series.');
      }
      throw error;
    }
  }

  async getEpisode(user: AuthenticatedUser, seriesId: string, episodeId: string) {
    const artist = await this.getArtistContext(user);
    const series = await this.getOwnedSeries(artist, seriesId);
    const episode = await this.getOwnedEpisode(series.id, episodeId);
    return this.formatEpisode(episode);
  }

  async updateEpisode(
    user: AuthenticatedUser,
    seriesId: string,
    episodeId: string,
    payload: UpdateArtistEpisodeDto,
  ) {
    const artist = await this.getArtistContext(user);
    const series = await this.getOwnedSeries(artist, seriesId);
    const currentEpisode = await this.getOwnedEpisode(series.id, episodeId);

    const nextAccessType = payload.accessType ?? currentEpisode.accessType;
    const prices = this.normalizePrices(
      nextAccessType,
      payload.priceFiat === undefined ? Number(currentEpisode.priceFiat ?? 0) : payload.priceFiat,
      payload.priceKtn === undefined ? Number(currentEpisode.priceKtn ?? 0) : payload.priceKtn,
    );
    const data: Prisma.EpisodeUpdateInput = {};

    if (payload.episodeNumber !== undefined) data.episodeNumber = payload.episodeNumber;
    if (payload.title !== undefined) data.title = this.requiredText(payload.title, 'title');
    if (payload.accessType !== undefined) data.accessType = payload.accessType;
    if (payload.priceFiat !== undefined || payload.accessType !== undefined) {
      data.priceFiat = prices.priceFiat;
    }
    if (payload.priceKtn !== undefined || payload.accessType !== undefined) {
      data.priceKtn = prices.priceKtn;
    }
    if (payload.imagePrefix !== undefined) {
      data.imagePrefix = this.optionalText(payload.imagePrefix);
    }
    if (payload.clearPublishedAt) {
      data.publishedAt = null;
    } else if (payload.publishedAt !== undefined) {
      data.publishedAt = this.parsePublishedAt(payload.publishedAt);
    }

    try {
      const episode = await this.prisma.episode.update({
        where: { id: currentEpisode.id },
        data,
        include: episodeInclude,
      });

      return this.formatEpisode(episode);
    } catch (error) {
      if (this.isUniqueConstraint(error)) {
        throw new ConflictException('Episode number already exists for this series.');
      }
      throw error;
    }
  }

  async replaceEpisodeImages(
    user: AuthenticatedUser,
    seriesId: string,
    episodeId: string,
    images: ArtistEpisodeImageDto[],
  ) {
    const artist = await this.getArtistContext(user);
    const series = await this.getOwnedSeries(artist, seriesId);
    const episode = await this.getOwnedEpisode(series.id, episodeId);
    const normalizedImages = this.normalizeImages(images);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.episodeImage.deleteMany({ where: { episodeId: episode.id } });

      if (normalizedImages.length) {
        await tx.episodeImage.createMany({
          data: normalizedImages.map((image) => ({
            ...image,
            episodeId: episode.id,
          })),
        });
      }

      return tx.episode.findUniqueOrThrow({
        where: { id: episode.id },
        include: episodeInclude,
      });
    });

    return this.formatEpisode(updated);
  }

  async appendUploadedEpisodeImage(
    user: AuthenticatedUser,
    seriesId: string,
    episodeId: string,
    file: {
      filename: string;
      originalName: string;
      mimetype: string;
      size: number;
    },
  ) {
    const artist = await this.getArtistContext(user);
    const series = await this.getOwnedSeries(artist, seriesId);
    const episode = await this.getOwnedEpisode(series.id, episodeId);
    const maxSortOrder = await this.prisma.episodeImage.aggregate({
      where: { episodeId: episode.id },
      _max: { sortOrder: true },
    });
    const sortOrder = (maxSortOrder._max.sortOrder ?? 0) + 1;
    const storageKey = `episodes/${file.filename}`;
    const url = this.publicUploadUrl(storageKey);

    await this.prisma.episodeImage.create({
      data: {
        episodeId: episode.id,
        url,
        storageKey,
        sortOrder,
      },
    });

    const updated = await this.prisma.episode.findUniqueOrThrow({
      where: { id: episode.id },
      include: episodeInclude,
    });

    return this.formatEpisode(updated);
  }

  async createEpisodeUploadIntent(
    user: AuthenticatedUser,
    seriesId: string,
    episodeId: string,
    payload: CreateEpisodeUploadIntentDto,
  ) {
    const artist = await this.getArtistContext(user);
    const series = await this.getOwnedSeries(artist, seriesId);
    const episode = await this.getOwnedEpisode(series.id, episodeId);
    const contentType = payload.contentType.trim().toLowerCase();
    if (!contentType.startsWith('image/')) {
      throw new BadRequestException('Only image upload intents are allowed.');
    }

    const storageKey = this.buildEpisodeStorageKey(series.id, episode.id, payload.filename);
    const provider = this.storageProvider();

    if (provider === 's3' || provider === 'r2') {
      const intent = this.createS3CompatibleUploadIntent(storageKey, contentType);
      return {
        provider,
        storageKey,
        url: intent.publicUrl,
        uploadUrl: intent.uploadUrl,
        method: 'PUT',
        headers: intent.headers,
        expiresAt: intent.expiresAt,
      };
    }

    return {
      provider: 'local',
      storageKey,
      url: this.publicUploadUrl(storageKey),
      uploadUrl: null,
      method: 'POST',
      headers: {},
      expiresAt: null,
      uploadEndpoint: `/artist/series/${series.id}/episodes/${episode.id}/images/upload`,
    };
  }

  async registerUploadedEpisodeImage(
    user: AuthenticatedUser,
    seriesId: string,
    episodeId: string,
    payload: RegisterEpisodeUploadedImageDto,
  ) {
    const artist = await this.getArtistContext(user);
    const series = await this.getOwnedSeries(artist, seriesId);
    const episode = await this.getOwnedEpisode(series.id, episodeId);
    const maxSortOrder = await this.prisma.episodeImage.aggregate({
      where: { episodeId: episode.id },
      _max: { sortOrder: true },
    });

    await this.prisma.episodeImage.create({
      data: {
        episodeId: episode.id,
        url: payload.url.trim(),
        storageKey: payload.storageKey.trim(),
        sortOrder: payload.sortOrder ?? (maxSortOrder._max.sortOrder ?? 0) + 1,
        width: payload.width ?? null,
        height: payload.height ?? null,
      },
    });

    const updated = await this.prisma.episode.findUniqueOrThrow({
      where: { id: episode.id },
      include: episodeInclude,
    });

    return this.formatEpisode(updated);
  }

  async getPublicationReadiness(user: AuthenticatedUser, seriesId: string) {
    const artist = await this.getArtistContext(user);
    const series = await this.getOwnedSeries(artist, seriesId);
    return this.buildReadiness(series.id);
  }

  async requestPublication(
    user: AuthenticatedUser,
    seriesId: string,
    payload: RequestPublicationDto,
  ) {
    const artist = await this.getArtistContext(user);
    const series = await this.getOwnedSeries(artist, seriesId);
    const readiness = await this.buildReadiness(series.id);

    if (!readiness.isReady) {
      throw new BadRequestException('Series is not ready for publication request.');
    }

    const existing = await this.prisma.seriesPublicationRequest.findFirst({
      where: {
        seriesId: series.id,
        status: 'PENDING',
      },
    });

    if (existing) {
      throw new ConflictException('A publication request is already pending.');
    }

    const request = await this.prisma.seriesPublicationRequest.create({
      data: {
        seriesId: series.id,
        requesterId: user.id,
        checklist: readiness.items,
        reason: this.optionalText(payload.note),
      },
      include: publicationRequestInclude,
    });

    return this.formatPublicationRequest(request);
  }

  private async buildReadiness(seriesId: string) {
    const series = await this.prisma.series.findUnique({
      where: { id: seriesId },
      include: {
        genres: true,
        episodes: {
          include: {
            images: { select: { id: true } },
          },
          orderBy: { episodeNumber: 'asc' },
        },
      },
    });

    if (!series) throw new NotFoundException('Series not found.');

    const hasEpisode = series.episodes.length > 0;
    const hasEpisodeImages = series.episodes.some(
      (episode) => episode.images.length > 0 || Boolean(episode.imagePrefix),
    );
    const paidEpisodesMissingPrice = series.episodes.filter(
      (episode) =>
        episode.accessType === 'PAID' && !episode.priceFiat && !episode.priceKtn,
    );

    const checks: Record<(typeof readinessKeys)[number], boolean> = {
      title: Boolean(series.title.trim()),
      description: Boolean(series.description || series.shortDescription),
      coverImage: Boolean(series.coverImageUrl),
      genre: series.genres.length > 0,
      updateDay: Boolean(series.updateDay),
      episode: hasEpisode,
      episodeImages: hasEpisodeImages,
      paidPricing: paidEpisodesMissingPrice.length === 0,
    };

    const items = readinessKeys.map((key) => ({
      key,
      ok: checks[key],
      detail:
        key === 'paidPricing' && paidEpisodesMissingPrice.length
          ? `${paidEpisodesMissingPrice.length} paid episode(s) need pricing.`
          : undefined,
    }));

    return {
      seriesId: series.id,
      status: series.status,
      isReady: items.every((item) => item.ok),
      items,
    };
  }

  private async getArtistContext(user: AuthenticatedUser): Promise<ArtistContext> {
    if (user.role !== 'ARTIST') {
      throw new ForbiddenException('Artist episode access requires ARTIST role.');
    }

    const artist = await this.prisma.artistProfile.findUnique({
      where: { userId: user.id },
      include: {
        groups: {
          select: { id: true, name: true },
        },
      },
    });

    if (!artist) throw new NotFoundException('Artist profile was not found for this user.');
    if (artist.groups.length === 0) {
      throw new NotFoundException('Artist profile is not assigned to any artist group.');
    }

    return artist;
  }

  private async getOwnedSeries(artist: ArtistContext, seriesId: string) {
    const series = await this.prisma.series.findFirst({
      where: {
        id: seriesId,
        artistGroupId: { in: artist.groups.map((group) => group.id) },
      },
      include: {
        artistGroup: {
          select: { id: true, name: true },
        },
      },
    });

    if (!series) throw new NotFoundException('Series was not found in this artist scope.');
    return series;
  }

  private async getOwnedEpisode(seriesId: string, episodeId: string) {
    const episode = await this.prisma.episode.findFirst({
      where: {
        seriesId,
        ...(Number.isNaN(Number(episodeId))
          ? { id: episodeId }
          : { episodeNumber: Number(episodeId) }),
      },
      include: episodeInclude,
    });

    if (!episode) throw new NotFoundException('Episode was not found in this series.');
    return episode;
  }

  private normalizeImages(images: ArtistEpisodeImageDto[]) {
    const seenSortOrders = new Set<number>();

    return images.map((image, index) => {
      const sortOrder = image.sortOrder ?? index + 1;
      if (seenSortOrders.has(sortOrder)) {
        throw new BadRequestException('Episode image sortOrder values must be unique.');
      }
      seenSortOrders.add(sortOrder);

      return {
        url: image.url.trim(),
        storageKey: this.optionalText(image.storageKey),
        sortOrder,
        width: image.width ?? null,
        height: image.height ?? null,
      };
    });
  }

  private normalizePrices(
    accessType: string,
    priceFiat?: number | null,
    priceKtn?: number | null,
  ) {
    if (accessType === 'FREE') {
      return { priceFiat: null, priceKtn: null };
    }

    const hasFiat = priceFiat !== null && priceFiat !== undefined && priceFiat > 0;
    const hasKtn = priceKtn !== null && priceKtn !== undefined && priceKtn > 0;

    return {
      priceFiat: hasFiat ? new Prisma.Decimal(priceFiat) : null,
      priceKtn: hasKtn ? new Prisma.Decimal(priceKtn) : null,
    };
  }

  private parsePublishedAt(value?: string | null) {
    const text = this.optionalText(value);
    if (!text) return null;
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('publishedAt must be a valid date.');
    }
    return date;
  }

  private requiredText(value: string, fieldName: string) {
    const text = value.trim();
    if (!text) throw new BadRequestException(`${fieldName} is required.`);
    return text;
  }

  private optionalText(value?: string | null) {
    const text = value?.trim();
    return text ? text : null;
  }

  private isUniqueConstraint(error: unknown) {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
  }

  private publicUploadUrl(storageKey: string) {
    const baseUrl =
      process.env.PUBLIC_BACKEND_URL ??
      process.env.API_PUBLIC_ORIGIN ??
      `http://localhost:${process.env.PORT ?? 3000}`;
    return `${baseUrl.replace(/\/$/, '')}/uploads/${storageKey}`;
  }

  private storageProvider() {
    return (process.env.OBJECT_STORAGE_PROVIDER ?? process.env.STORAGE_PROVIDER ?? 'local')
      .trim()
      .toLowerCase();
  }

  private buildEpisodeStorageKey(seriesId: string, episodeId: string, filename: string) {
    const extension = extname(filename).toLowerCase().replace(/[^.\w]/g, '') || '.jpg';
    return `episodes/${seriesId}/${episodeId}/${Date.now()}-${randomUUID()}${extension}`;
  }

  private createS3CompatibleUploadIntent(storageKey: string, contentType: string) {
    const endpoint = this.requiredEnv('S3_ENDPOINT');
    const bucket = this.requiredEnv('S3_BUCKET');
    const region = process.env.S3_REGION ?? 'auto';
    const accessKeyId = this.requiredEnv('S3_ACCESS_KEY_ID');
    const secretAccessKey = this.requiredEnv('S3_SECRET_ACCESS_KEY');
    const expiresIn = Number(process.env.S3_UPLOAD_EXPIRES_SECONDS ?? 900);
    const endpointUrl = new URL(endpoint);
    const encodedKey = storageKey.split('/').map(encodeURIComponent).join('/');
    const canonicalUri = `/${bucket}/${encodedKey}`;
    const now = new Date();
    const amzDate = this.awsDate(now);
    const dateStamp = amzDate.slice(0, 8);
    const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
    const signedHeaders = 'content-type;host';
    const query = new URLSearchParams({
      'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
      'X-Amz-Credential': `${accessKeyId}/${credentialScope}`,
      'X-Amz-Date': amzDate,
      'X-Amz-Expires': String(Math.min(Math.max(expiresIn, 60), 3600)),
      'X-Amz-SignedHeaders': signedHeaders,
    });
    const canonicalQuery = Array.from(query.entries())
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
      .sort()
      .join('&');
    const canonicalHeaders = `content-type:${contentType}\nhost:${endpointUrl.host}\n`;
    const canonicalRequest = [
      'PUT',
      canonicalUri,
      canonicalQuery,
      canonicalHeaders,
      signedHeaders,
      'UNSIGNED-PAYLOAD',
    ].join('\n');
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      createHash('sha256').update(canonicalRequest).digest('hex'),
    ].join('\n');
    const signature = createHmac('sha256', this.signingKey(secretAccessKey, dateStamp, region))
      .update(stringToSign)
      .digest('hex');
    query.set('X-Amz-Signature', signature);

    return {
      uploadUrl: `${endpointUrl.origin}${canonicalUri}?${query.toString()}`,
      publicUrl: this.publicObjectUrl(storageKey, bucket, endpointUrl),
      headers: { 'Content-Type': contentType },
      expiresAt: new Date(now.getTime() + Math.min(Math.max(expiresIn, 60), 3600) * 1000).toISOString(),
    };
  }

  private publicObjectUrl(storageKey: string, bucket: string, endpointUrl: URL) {
    const publicBase = process.env.S3_PUBLIC_BASE_URL ?? process.env.CLOUDFRONT_DOMAIN;
    if (publicBase) return `${publicBase.replace(/\/$/, '')}/${storageKey}`;
    return `${endpointUrl.origin}/${bucket}/${storageKey}`;
  }

  private awsDate(value: Date) {
    return value.toISOString().replace(/[:-]|\.\d{3}/g, '');
  }

  private signingKey(secret: string, dateStamp: string, region: string) {
    const dateKey = createHmac('sha256', `AWS4${secret}`).update(dateStamp).digest();
    const regionKey = createHmac('sha256', dateKey).update(region).digest();
    const serviceKey = createHmac('sha256', regionKey).update('s3').digest();
    return createHmac('sha256', serviceKey).update('aws4_request').digest();
  }

  private requiredEnv(key: string) {
    const value = process.env[key]?.trim();
    if (!value) throw new BadRequestException(`${key} is required for object storage uploads.`);
    return value;
  }

  private formatSeriesSummary(series: {
    id: string;
    title: string;
    status: string;
    artistGroup: { id: string; name: string };
  }) {
    return {
      id: series.id,
      title: series.title,
      status: series.status,
      artistGroup: series.artistGroup,
    };
  }

  private formatEpisode(episode: EpisodeRecord) {
    return {
      id: episode.id,
      seriesId: episode.seriesId,
      episodeNumber: episode.episodeNumber,
      title: episode.title,
      accessType: episode.accessType,
      priceFiat: episode.priceFiat === null ? null : Number(episode.priceFiat),
      priceKtn: episode.priceKtn === null ? null : Number(episode.priceKtn),
      imagePrefix: episode.imagePrefix,
      publishedAt: episode.publishedAt?.toISOString() ?? null,
      createdAt: episode.createdAt.toISOString(),
      updatedAt: episode.updatedAt.toISOString(),
      imageCount: episode.images.length,
      images: episode.images.map((image) => ({
        id: image.id,
        url: image.url,
        storageKey: image.storageKey,
        sortOrder: image.sortOrder,
        width: image.width,
        height: image.height,
      })),
    };
  }

  private formatPublicationRequest(request: PublicationRequestRecord) {
    return {
      id: request.id,
      status: request.status,
      reason: request.reason,
      reviewedAt: request.reviewedAt?.toISOString() ?? null,
      createdAt: request.createdAt.toISOString(),
      updatedAt: request.updatedAt.toISOString(),
      series: {
        id: request.series.id,
        title: request.series.title,
        status: request.series.status,
        artistGroup: request.series.artistGroup,
      },
      requester: {
        id: request.requester.id,
        nickname: request.requester.nickname,
        email: request.requester.email,
      },
      reviewer: request.reviewer
        ? {
            id: request.reviewer.id,
            nickname: request.reviewer.nickname,
            email: request.reviewer.email,
          }
        : null,
      checklist: request.checklist,
    };
  }
}

export const publicationRequestInclude = {
  series: {
    select: {
      id: true,
      title: true,
      status: true,
      artistGroup: {
        select: { id: true, name: true },
      },
    },
  },
  requester: {
    select: { id: true, nickname: true, email: true },
  },
  reviewer: {
    select: { id: true, nickname: true, email: true },
  },
} satisfies Prisma.SeriesPublicationRequestInclude;

export type PublicationRequestRecord = Prisma.SeriesPublicationRequestGetPayload<{
  include: typeof publicationRequestInclude;
}>;
