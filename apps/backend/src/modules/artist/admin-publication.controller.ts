import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { PublicationRequestStatus } from '@prisma/client';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';
import { AdminPublicationService } from './admin-publication.service.js';
import { ReviewPublicationDto } from './dto/artist-episode.dto.js';

@Controller('admin/publication-requests')
@UseGuards(AuthGuard, RolesGuard)
@Roles('SUPER_ADMIN')
export class AdminPublicationController {
  constructor(private readonly adminPublicationService: AdminPublicationService) {}

  @Get()
  async list(@Query('status') status?: PublicationRequestStatus) {
    const data = await this.adminPublicationService.list(status);
    return { success: true, data };
  }

  @Get(':requestId')
  async get(@Param('requestId') requestId: string) {
    const data = await this.adminPublicationService.get(requestId);
    return { success: true, data };
  }

  @Post(':requestId/approve')
  async approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('requestId') requestId: string,
    @Body() body: ReviewPublicationDto,
  ) {
    const data = await this.adminPublicationService.approve(user, requestId, body);
    return { success: true, data };
  }

  @Post(':requestId/reject')
  async reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('requestId') requestId: string,
    @Body() body: ReviewPublicationDto,
  ) {
    const data = await this.adminPublicationService.reject(user, requestId, body);
    return { success: true, data };
  }
}
