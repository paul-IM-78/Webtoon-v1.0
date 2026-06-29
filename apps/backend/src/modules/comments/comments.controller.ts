import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { CommentsService } from './comments.service.js';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { AuthTokenService } from '../../common/auth/auth-token.service.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';

function parseNumber(value: string | undefined) {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : undefined;
}

function parseCommentSort(value: string | undefined) {
  return value === 'popular' ? 'popular' : 'latest';
}

@Controller()
export class CommentsController {
  constructor(
    private readonly commentsService: CommentsService,
    private readonly authTokenService: AuthTokenService,
  ) {}

  @Get('episodes/:episodeId/comments')
  async listComments(
    @Param('episodeId') episodeId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sort') sort?: string,
    @Req() request?: Request,
  ) {
    return this.commentsService.listEpisodeComments({
      episodeId,
      page: parseNumber(page),
      limit: parseNumber(limit),
      sort: parseCommentSort(sort),
      viewer: this.getOptionalUser(request),
    });
  }

  @Post('episodes/:episodeId/comments')
  @UseGuards(AuthGuard)
  async createComment(
    @Param('episodeId') episodeId: string,
    @Body('content') content: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commentsService.createEpisodeComment(episodeId, user, content);
  }

  @Patch('comments/:commentId')
  @UseGuards(AuthGuard)
  async updateComment(
    @Param('commentId') commentId: string,
    @Body('content') content: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commentsService.updateComment(commentId, user, content);
  }

  @Delete('comments/:commentId')
  @UseGuards(AuthGuard)
  async deleteComment(
    @Param('commentId') commentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commentsService.deleteComment(commentId, user);
  }

  @Post('comments/:commentId/like')
  @UseGuards(AuthGuard)
  async likeComment(
    @Param('commentId') commentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commentsService.likeComment(commentId, user);
  }

  @Delete('comments/:commentId/like')
  @UseGuards(AuthGuard)
  async unlikeComment(
    @Param('commentId') commentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commentsService.unlikeComment(commentId, user);
  }

  @Patch('comments/:commentId/hide')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async hideComment(
    @Param('commentId') commentId: string,
    @Body('isHidden') isHidden: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.commentsService.setCommentHidden(commentId, user, isHidden);
  }

  private getOptionalUser(request: Request | undefined) {
    const authHeader = request?.header('authorization');
    if (!authHeader?.startsWith('Bearer ')) return null;

    try {
      return this.authTokenService.verify(authHeader.slice(7).trim());
    } catch {
      return null;
    }
  }
}
