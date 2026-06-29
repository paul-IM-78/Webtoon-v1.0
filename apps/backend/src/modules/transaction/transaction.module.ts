import { Module, forwardRef } from '@nestjs/common';
import { TransactionController } from './transaction.controller.js';
import { TransactionManagerService } from './transaction-manager.service.js';
import { QueueModule } from '../queue/queue.module.js';
import { OpsModule } from '../ops/ops.module.js';

/**
 * TransactionModule
 *
 * 트랜잭션 관련 모든 컴포넌트를 캡슐화합니다.
 *
 * Step 3 업데이트:
 *   - QueueModule을 import하여 TransactionProducerService에 접근
 *   - Controller에서 트랜잭션 생성 시 자동 큐 등록
 *
 * 순환 참조 처리:
 *   TransactionModule ↔ QueueModule 간 순환 참조를 forwardRef로 해결
 *   - TransactionModule → QueueModule (Producer 사용)
 *   - QueueModule → TransactionModule (Consumer가 Manager 사용)
 */
@Module({
  imports: [forwardRef(() => QueueModule), OpsModule],
  controllers: [TransactionController],
  providers: [TransactionManagerService],
  exports: [TransactionManagerService],
})
export class TransactionModule {}
