import { Module } from '@nestjs/common';
import { PaymentController } from './payment.controller.js';
import { PaymentService } from './payment.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ExchangeRateModule } from '../exchange-rate/exchange-rate.module.js';
import { OpsModule } from '../ops/ops.module.js';

@Module({
  imports: [PrismaModule, ExchangeRateModule, OpsModule],
  controllers: [PaymentController],
  providers: [PaymentService],
  exports: [PaymentService],
})
export class PaymentModule {}
