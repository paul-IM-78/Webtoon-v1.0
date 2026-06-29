import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import type { OpsAlertSeverity, OpsAlertStatus } from '@prisma/client';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';
import { OpsService } from './ops.service.js';
import type { OpsSettingsBundle } from './ops-settings.js';

@Controller('ops')
@UseGuards(AuthGuard, RolesGuard)
@Roles('SUPER_ADMIN')
export class OpsController {
  constructor(private readonly opsService: OpsService) {}

  @Get('alerts')
  async listAlerts() {
    const alerts = await this.opsService.listAlerts();
    return { success: true, data: alerts };
  }

  @Patch('alerts/:id')
  async updateAlert(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    body: {
      status?: OpsAlertStatus;
      severity?: OpsAlertSeverity;
      assignee?: string | null;
      notes?: string | null;
    },
  ) {
    const alert = await this.opsService.updateAlert(id, body, user);
    return { success: true, data: alert };
  }

  @Post('alerts/:id/ack')
  async acknowledgeAlert(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    const alert = await this.opsService.acknowledgeAlert(id, user);
    return { success: true, data: alert };
  }

  @Get('audit-logs')
  async listAuditLogs(
    @Query('targetType') targetType?: string,
    @Query('targetId') targetId?: string,
  ) {
    const logs = await this.opsService.listAuditLogs({ targetType, targetId });
    return { success: true, data: logs };
  }

  @Get('settings')
  async getSettings() {
    const settings = await this.opsService.getSettings();
    return { success: true, data: settings };
  }

  @Patch('settings')
  async updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: Partial<OpsSettingsBundle>,
  ) {
    const settings = await this.opsService.updateSettings(body, user);
    return { success: true, data: settings };
  }
}
