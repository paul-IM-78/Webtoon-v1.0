import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { jest } from '@jest/globals';
import { CommentsService } from './comments.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';

function user(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: 'user-a',
    email: 'user-a@example.com',
    nickname: 'Reader A',
    role: Role.USER,
    walletAddress: null,
    ...overrides,
  };
}

function comment(overrides: Record<string, unknown> = {}) {
  return {
    id: 'comment-a',
    episodeId: 'episode-a',
    userId: 'user-a',
    content: 'Loved this episode',
    likeCount: 2,
    isHidden: false,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    user: {
      id: 'user-a',
      nickname: 'Reader A',
      walletAddress: null,
    },
    likes: [],
    ...overrides,
  };
}

function createService() {
  const prisma = {
    episode: {
      findUnique: jest.fn(),
    },
    episodeComment: {
      count: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    episodeCommentLike: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn((operations: Array<Promise<unknown>>) =>
      Promise.all(operations),
    ),
  };

  return {
    prisma,
    service: new CommentsService(prisma as never),
  };
}

describe('CommentsService', () => {
  it('lists only visible episode comments and marks viewer state', async () => {
    const { prisma, service } = createService();
    prisma.episode.findUnique.mockResolvedValue({ id: 'episode-a' } as never);
    prisma.episodeComment.count.mockResolvedValue(1 as never);
    prisma.episodeComment.findMany.mockResolvedValue([
      comment({
        likes: [{ id: 'like-a' }],
      }),
    ] as never);

    const result = await service.listEpisodeComments({
      episodeId: 'episode-a',
      viewer: user(),
    });

    expect(prisma.episodeComment.count).toHaveBeenCalledWith({
      where: { episodeId: 'episode-a', isHidden: false },
    });
    expect(prisma.episodeComment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { episodeId: 'episode-a', isHidden: false },
      }),
    );
    expect(result.items[0]).toEqual(
      expect.objectContaining({
        id: 'comment-a',
        authorName: 'Reader A',
        isLikedByMe: true,
        isMine: true,
      }),
    );
    expect(result.pagination.totalCount).toBe(1);
  });

  it('allows an author to update their own visible comment', async () => {
    const { prisma, service } = createService();
    prisma.episodeComment.findUnique.mockResolvedValue({
      id: 'comment-a',
      userId: 'user-a',
      isHidden: false,
    } as never);
    prisma.episodeComment.update.mockResolvedValue(
      comment({ content: 'Updated comment' }) as never,
    );

    const result = await service.updateComment(
      'comment-a',
      user(),
      '  Updated comment  ',
    );

    expect(prisma.episodeComment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'comment-a' },
        data: { content: 'Updated comment' },
      }),
    );
    expect(result.content).toBe('Updated comment');
  });

  it('rejects updates from non-authors', async () => {
    const { prisma, service } = createService();
    prisma.episodeComment.findUnique.mockResolvedValue({
      id: 'comment-a',
      userId: 'user-b',
      isHidden: false,
    } as never);

    await expect(
      service.updateComment('comment-a', user(), 'Nope'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.episodeComment.update).not.toHaveBeenCalled();
  });

  it('rejects liking your own comment', async () => {
    const { prisma, service } = createService();
    prisma.episodeComment.findUnique.mockResolvedValue({
      id: 'comment-a',
      userId: 'user-a',
      isHidden: false,
    } as never);

    await expect(service.likeComment('comment-a', user())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.episodeCommentLike.create).not.toHaveBeenCalled();
  });

  it('keeps duplicate likes idempotent', async () => {
    const { prisma, service } = createService();
    prisma.episodeComment.findUnique.mockResolvedValue({
      id: 'comment-a',
      userId: 'user-b',
      isHidden: false,
    } as never);
    prisma.episodeCommentLike.findUnique.mockResolvedValue({
      id: 'like-a',
    } as never);
    prisma.episodeComment.findFirst.mockResolvedValue(
      comment({
        userId: 'user-b',
        likes: [{ id: 'like-a' }],
      }) as never,
    );

    const result = await service.likeComment('comment-a', user());

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(result.isLikedByMe).toBe(true);
  });

  it('allows only SUPER_ADMIN to change hide state', async () => {
    const { prisma, service } = createService();

    await expect(
      service.setCommentHidden('comment-a', user(), true),
    ).rejects.toBeInstanceOf(ForbiddenException);

    prisma.episodeComment.findUnique.mockResolvedValue({
      id: 'comment-a',
      userId: 'user-a',
      isHidden: false,
    } as never);
    prisma.episodeComment.update.mockResolvedValue(
      comment({ isHidden: true }) as never,
    );

    const result = await service.setCommentHidden(
      'comment-a',
      user({ role: Role.SUPER_ADMIN }),
      true,
    );

    expect(result.isHidden).toBe(true);
  });
});
