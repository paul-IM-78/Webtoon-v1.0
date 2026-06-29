import {
  Controller,
  Get,
  Post,
  Query,
  HttpCode,
  HttpStatus,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { TransactionSchedulerService } from './transaction-scheduler.service.js';
import { SkipSignature } from '../../common/decorators/skip-signature.decorator.js';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { OpsAuditService } from '../ops/ops-audit.service.js';

/**
 * SchedulerController
 *
 * Watchdog 관리용 REST API.
 * 운영 환경에서는 관리자 인증을 추가해야 합니다.
 *
 * 엔드포인트:
 *   POST /scheduler/watchdog/trigger          — Watchdog 즉시 실행
 *   POST /scheduler/watchdog/scan?threshold=N — 커스텀 임계값으로 스캔
 *   GET  /scheduler/watchdog/status           — Watchdog 상태 조회
 */
@Controller('scheduler')
export class SchedulerController {
  private readonly logger = new Logger(SchedulerController.name);

  constructor(
    private readonly schedulerService: TransactionSchedulerService,
    private readonly opsAudit: OpsAuditService,
  ) {}

  /**
   * POST /scheduler/watchdog/trigger
   *
   * Watchdog를 수동으로 즉시 실행합니다.
   * PROCESSING과 RETRYING 상태의 고착된 트랜잭션을 모두 스캔합니다.
   */
  @Post('watchdog/trigger')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  async triggerWatchdog(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{
    success: boolean;
    data: {
      processing: { scanned: number; recovered: number };
      retrying: { scanned: number; recovered: number };
    };
  }> {
    this.logger.log('POST /scheduler/watchdog/trigger — 수동 Watchdog 실행');

    const result = await this.schedulerService.triggerManualScan();
    await this.opsAudit.record({
      actor: user,
      action: 'ops.watchdog.trigger',
      targetType: 'Watchdog',
      targetId: 'manual',
      after: result,
    });

    return {
      success: true,
      data: result,
    };
  }

  /**
   * POST /scheduler/watchdog/scan?threshold=N
   *
   * 커스텀 임계값(분)으로 PROCESSING 상태 트랜잭션을 스캔합니다.
   * 테스트에서 짧은 임계값으로 빠르게 검증할 때 유용합니다.
   *
   * @param threshold - stale 판정 임계값 (분), 기본값 10
   */
  @Post('watchdog/scan')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @HttpCode(HttpStatus.OK)
  async scanWithThreshold(
    @CurrentUser() user: AuthenticatedUser,
    @Query('threshold') threshold?: string,
  ): Promise<{
    success: boolean;
    data: {
      thresholdMinutes: number;
      scanned: number;
      recovered: number;
      transactions: Array<{ id: string; previousStatus: string }>;
    };
  }> {
    const thresholdMinutes = threshold ? parseInt(threshold, 10) : 10;

    this.logger.log(
      `POST /scheduler/watchdog/scan — 커스텀 임계값: ${thresholdMinutes}분`,
    );

    const result =
      await this.schedulerService.scanWithCustomThreshold(thresholdMinutes);
    await this.opsAudit.record({
      actor: user,
      action: 'ops.watchdog.scan',
      targetType: 'Watchdog',
      targetId: `threshold:${thresholdMinutes}`,
      after: result,
      metadata: { thresholdMinutes },
    });

    return {
      success: true,
      data: {
        thresholdMinutes,
        ...result,
      },
    };
  }

  /**
   * GET /scheduler/watchdog/status
   *
   * Watchdog 및 스케줄러 상태를 반환합니다.
   */
  @Get('watchdog/status')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async getWatchdogStatus(): Promise<{
    success: boolean;
    data: {
      enabled: boolean;
      cronJobs: string[];
      timestamp: string;
      recentRuns: Awaited<ReturnType<TransactionSchedulerService['getRecentRuns']>>;
    };
  }> {
    const recentRuns = await this.schedulerService.getRecentRuns();
    return {
      success: true,
      data: {
        enabled: true,
        cronJobs: [
          'watchdog-stalled-processing (매 5분)',
          'watchdog-stuck-retrying (매 5분)',
          'watchdog-health-report (매 10분)',
        ],
        timestamp: new Date().toISOString(),
        recentRuns,
      },
    };
  }

  @Get('watchdog/runs')
  @SkipSignature()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async getWatchdogRuns(): Promise<{
    success: boolean;
    data: Awaited<ReturnType<TransactionSchedulerService['getRecentRuns']>>;
  }> {
    return {
      success: true,
      data: await this.schedulerService.getRecentRuns(),
    };
  }
}
