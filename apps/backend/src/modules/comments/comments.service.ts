import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';

type CommentSort = 'latest' | 'popular';

interface ListCommentParams {
  episodeId: string;
  page?: number;
  limit?: number;
  sort?: CommentSort;
  viewer?: AuthenticatedUser | null;
}

const MAX_COMMENT_LENGTH = 500;

function normalizeContent(content: unknown) {
  if (typeof content !== 'string') {
    throw new BadRequestException('content must be a string.');
  }

  const normalized = content.trim();
  if (normalized.length < 1) {
    throw new BadRequestException('content must not be empty.');
  }

  if (normalized.length > MAX_COMMENT_LENGTH) {
    throw new BadRequestException(
      `content must be ${MAX_COMMENT_LENGTH} characters or fewer.`,
    );
  }

  return normalized;
}

function clampPage(value: number | undefined) {
  return Number.isInteger(value) && value && value > 0 ? value : 1;
}

function clampLimit(value: number | undefined) {
  if (!Number.isInteger(value) || !value || value < 1) return 20;
  return Math.min(value, 50);
}

function shortWallet(value: string) {
  if (value.length <= 12) return value;
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

function shortUserId(value: string) {
  const compact = value.replace(/[^a-zA-Z0-9]/g, '');
  if (compact.length <= 10) return `user_${compact}`;
  return `user_${compact.slice(0, 6)}${compact.slice(-4)}`;
}

@Injectable()
export class CommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async listEpisodeComments(params: ListCommentParams) {
    await this.ensureEpisode(params.episodeId);

    const page = clampPage(params.page);
    const limit = clampLimit(params.limit);
    const skip = (page - 1) * limit;
    const sort = params.sort ?? 'latest';
    const where: Prisma.EpisodeCommentWhereInput = {
      episodeId: params.episodeId,
      isHidden: false,
    };
    const orderBy: Prisma.EpisodeCommentOrderByWithRelationInput[] =
      sort === 'popular'
        ? [{ likeCount: 'desc' }, { createdAt: 'desc' }]
        : [{ createdAt: 'desc' }];

    const [totalCount, comments] = await Promise.all([
      this.prisma.episodeComment.count({ where }),
      this.prisma.episodeComment.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              nickname: true,
              walletAddress: true,
            },
          },
          likes: params.viewer
            ? {
                where: { userId: params.viewer.id },
                select: { id: true },
              }
            : false,
        },
        orderBy,
        skip,
        take: limit,
      }),
    ]);

    return {
      items: comments.map((comment) =>
        this.formatComment(comment, params.viewer ?? null),
      ),
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        hasNextPage: skip + comments.length < totalCount,
      },
    };
  }

  async createEpisodeComment(
    episodeId: string,
    user: AuthenticatedUser,
    content: unknown,
  ) {
    await this.ensureEpisode(episodeId);
    const normalized = normalizeContent(content);

    const comment = await this.prisma.episodeComment.create({
      data: {
        episodeId,
        userId: user.id,
        content: normalized,
      },
      include: this.commentInclude(user.id),
    });

    return this.formatComment(comment, user);
  }

  async updateComment(
    commentId: string,
    user: AuthenticatedUser,
    content: unknown,
  ) {
    const normalized = normalizeContent(content);
    const comment = await this.getCommentForMutation(commentId);

    if (comment.isHidden) {
      throw new ForbiddenException('Hidden comments cannot be edited.');
    }

    if (comment.userId !== user.id) {
      throw new ForbiddenException('Only the comment author can edit this comment.');
    }

    const updated = await this.prisma.episodeComment.update({
      where: { id: commentId },
      data: { content: normalized },
      include: this.commentInclude(user.id),
    });

    return this.formatComment(updated, user);
  }

  async deleteComment(commentId: string, user: AuthenticatedUser) {
    const comment = await this.getCommentForMutation(commentId);
    const isAdmin = user.role === Role.SUPER_ADMIN;

    if (comment.userId !== user.id && !isAdmin) {
      throw new ForbiddenException('Only the comment author can delete this comment.');
    }

    const updated = await this.prisma.episodeComment.update({
      where: { id: commentId },
      data: { isHidden: true },
      include: this.commentInclude(user.id),
    });

    return {
      deleted: true,
      comment: this.formatComment(updated, user),
    };
  }

  async likeComment(commentId: string, user: AuthenticatedUser) {
    const comment = await this.getCommentForMutation(commentId);

    if (comment.isHidden) {
      throw new NotFoundException('Comment not found.');
    }

    if (comment.userId === user.id) {
      throw new ForbiddenException('You cannot like your own comment.');
    }

    const existing = await this.prisma.episodeCommentLike.findUnique({
      where: { userId_commentId: { userId: user.id, commentId } },
    });

    if (!existing) {
      await this.prisma.$transaction([
        this.prisma.episodeCommentLike.create({
          data: { userId: user.id, commentId },
        }),
        this.prisma.episodeComment.update({
          where: { id: commentId },
          data: { likeCount: { increment: 1 } },
        }),
      ]);
    }

    return this.findVisibleComment(commentId, user);
  }

  async unlikeComment(commentId: string, user: AuthenticatedUser) {
    const existing = await this.prisma.episodeCommentLike.findUnique({
      where: { userId_commentId: { userId: user.id, commentId } },
    });

    if (existing) {
      await this.prisma.$transaction([
        this.prisma.episodeCommentLike.delete({ where: { id: existing.id } }),
        this.prisma.episodeComment.update({
          where: { id: commentId },
          data: { likeCount: { decrement: 1 } },
        }),
      ]);
    }

    return this.findVisibleComment(commentId, user);
  }

  async setCommentHidden(
    commentId: string,
    user: AuthenticatedUser,
    isHidden: unknown,
  ) {
    if (user.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException('Only SUPER_ADMIN can hide comments.');
    }

    if (typeof isHidden !== 'boolean') {
      throw new BadRequestException('isHidden must be a boolean.');
    }

    const comment = await this.getCommentForMutation(commentId);
    const updated = await this.prisma.episodeComment.update({
      where: { id: comment.id },
      data: { isHidden },
      include: this.commentInclude(user.id),
    });

    return this.formatComment(updated, user);
  }

  private async ensureEpisode(episodeId: string) {
    const episode = await this.prisma.episode.findUnique({
      where: { id: episodeId },
      select: { id: true },
    });

    if (!episode) {
      throw new NotFoundException('Episode not found.');
    }
  }

  private async getCommentForMutation(commentId: string) {
    const comment = await this.prisma.episodeComment.findUnique({
      where: { id: commentId },
      select: {
        id: true,
        userId: true,
        isHidden: true,
      },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found.');
    }

    return comment;
  }

  private async findVisibleComment(commentId: string, viewer: AuthenticatedUser) {
    const comment = await this.prisma.episodeComment.findFirst({
      where: { id: commentId, isHidden: false },
      include: this.commentInclude(viewer.id),
    });

    if (!comment) {
      throw new NotFoundException('Comment not found.');
    }

    return this.formatComment(comment, viewer);
  }

  private commentInclude(viewerUserId?: string) {
    return {
      user: {
        select: {
          id: true,
          nickname: true,
          walletAddress: true,
        },
      },
      likes: viewerUserId
        ? {
            where: { userId: viewerUserId },
            select: { id: true },
          }
        : false,
    } satisfies Prisma.EpisodeCommentInclude;
  }

  private formatComment(
    comment: Prisma.EpisodeCommentGetPayload<{
      include: ReturnType<CommentsService['commentInclude']>;
    }>,
    viewer: AuthenticatedUser | null,
  ) {
    const walletAddress = comment.user.walletAddress;
    const authorName =
      comment.user.nickname ||
      (walletAddress ? shortWallet(walletAddress) : shortUserId(comment.user.id));

    return {
      id: comment.id,
      episodeId: comment.episodeId,
      userId: comment.userId,
      authorName,
      content: comment.content,
      likeCount: comment.likeCount,
      isHidden: comment.isHidden,
      isLikedByMe: Boolean(comment.likes?.length),
      isMine: viewer?.id === comment.userId,
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
    };
  }
}
