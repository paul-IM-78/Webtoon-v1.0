import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { SettlementService } from './settlement.service.js';
import type { Settlement, SettlementStatus } from '@prisma/client';
import { ApproveSettlementDto } from './dto/approve-settlement.dto.js';
import { RejectSettlementDto } from './dto/reject-settlement.dto.js';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';

/**
 * SettlementController — 정산 관리 API
 *
 * Endpoints:
 *   POST /settlements/calculate   — 정산 계산 (미리보기)
 *   POST /settlements/create      — 정산 레코드 생성
 *   POST /settlements/:id/execute — 정산 확정 실행
 *   GET  /settlements             — 정산 목록
 *   GET  /settlements/stats       — 정산 통계
 */
@Controller('settlements')
@UseGuards(AuthGuard, RolesGuard)
@Roles('AGENCY_ADMIN', 'SUPER_ADMIN')
export class SettlementController {
  constructor(private readonly settlementService: SettlementService) {}

  @Post('calculate')
  @HttpCode(HttpStatus.OK)
  async calculateSettlement(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      agencyId: string;
      periodStart: string;
      periodEnd: string;
    },
  ): Promise<{ success: boolean; data: unknown }> {
    const preview = await this.settlementService.calculateSettlement(
      body.agencyId,
      new Date(body.periodStart),
      new Date(body.periodEnd),
      user,
    );
    return { success: true, data: preview };
  }

  @Post('create')
  @HttpCode(HttpStatus.CREATED)
  async createSettlement(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      agencyId: string;
      periodStart: string;
      periodEnd: string;
      requestedBy?: string;
    },
  ): Promise<{ success: boolean; data: Settlement }> {
    const settlement = await this.settlementService.createSettlement({
      agencyId: body.agencyId,
      periodStart: new Date(body.periodStart),
      periodEnd: new Date(body.periodEnd),
      requestedBy: body.requestedBy ?? user.id,
      actor: user,
    });
    return { success: true, data: settlement };
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  async approveSettlement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ApproveSettlementDto,
  ): Promise<{ success: boolean; data: Settlement }> {
    const settlement = await this.settlementService.approveSettlement(
      id,
      { ...dto, actorId: user.id },
      user,
    );
    return { success: true, data: settlement };
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  async rejectSettlement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectSettlementDto,
  ): Promise<{ success: boolean; data: Settlement }> {
    const settlement = await this.settlementService.rejectSettlement(
      id,
      { ...dto, actorId: user.id },
      user,
    );
    return { success: true, data: settlement };
  }

  @Post(':id/execute')
  @HttpCode(HttpStatus.OK)
  async executeSettlement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<{ success: boolean; data: Settlement }> {
    const settlement = await this.settlementService.executeSettlement(id, user);
    return { success: true, data: settlement };
  }

  @Get('stats')
  async getStats(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ success: boolean; data: unknown }> {
    const stats = await this.settlementService.getSettlementStats(user);
    return { success: true, data: stats };
  }

  @Get()
  async getSettlements(
    @CurrentUser() user: AuthenticatedUser,
    @Query('agencyId') agencyId?: string,
    @Query('status') status?: SettlementStatus,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<{ success: boolean; data: Settlement[] }> {
    const settlements = await this.settlementService.getSettlements({
      agencyId,
      status,
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : undefined,
      actor: user,
    });
    return { success: true, data: settlements };
  }
}
