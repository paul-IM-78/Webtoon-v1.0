import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';
import { ArtistDashboardService } from './artist-dashboard.service.js';

@Controller('artist/me')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ARTIST')
export class ArtistDashboardController {
  constructor(private readonly artistDashboardService: ArtistDashboardService) {}

  @Get('series')
  async getMySeries(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.artistDashboardService.getSeries(user);
    return { success: true, data };
  }

  @Get('analytics')
  async getMyAnalytics(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.artistDashboardService.getAnalytics(user);
    return { success: true, data };
  }

  @Get('workbench')
  async getMyWorkbench(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.artistDashboardService.getWorkbench(user);
    return { success: true, data };
  }

  @Get('settlements')
  async getMySettlements(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.artistDashboardService.getSettlements(user);
    return { success: true, data };
  }
}
