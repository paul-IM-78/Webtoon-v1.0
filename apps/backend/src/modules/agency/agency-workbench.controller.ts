import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { SettlementStatus } from '@prisma/client';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';
import { AgencyWorkbenchService } from './agency-workbench.service.js';

@Controller('agency/me')
@UseGuards(AuthGuard, RolesGuard)
@Roles('AGENCY_ADMIN')
export class AgencyWorkbenchController {
  constructor(private readonly agencyWorkbenchService: AgencyWorkbenchService) {}

  @Get('workbench')
  async getWorkbench(
    @CurrentUser() user: AuthenticatedUser,
    @Query('q') q?: string,
    @Query('agencyId') agencyId?: string,
    @Query('groupId') groupId?: string,
    @Query('settlementStatus') settlementStatus?: SettlementStatus,
  ) {
    const data = await this.agencyWorkbenchService.getWorkbench(user, {
      q,
      agencyId,
      groupId,
      settlementStatus,
    });

    return { success: true, data };
  }
}
