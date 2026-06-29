import { Module, forwardRef } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { TransactionSchedulerService } from './transaction-scheduler.service.js';
import { SchedulerController } from './scheduler.controller.js';
import { TransactionModule } from '../transaction/transaction.module.js';
import { QueueModule } from '../queue/queue.module.js';
import { OpsModule } from '../ops/ops.module.js';

/**
 * SchedulerModule
 *
 * Watchdog 크론 잡과 수동 트리거 API를 제공하는 모듈.
 *
 * 구성요소:
 *   - ScheduleModule: NestJS 크론 잡 인프라
 *   - TransactionSchedulerService: Watchdog 로직 (3개 크론 잡)
 *   - SchedulerController: 수동 트리거 + 상태 조회 API
 *
 * 의존성:
 *   - TransactionModule: TransactionManagerService (DB 조회/리셋)
 *   - QueueModule: TransactionProducerService (큐 재등록)
 */
@Module({
  imports: [
    ScheduleModule.forRoot(),
    forwardRef(() => TransactionModule),
    forwardRef(() => QueueModule),
    OpsModule,
  ],
  controllers: [SchedulerController],
  providers: [TransactionSchedulerService],
  exports: [TransactionSchedulerService],
})
export class SchedulerModule {}
