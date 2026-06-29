import { Module } from '@nestjs/common';
import { SettlementController } from './settlement.controller.js';
import { SettlementService } from './settlement.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PaymentModule } from '../payment/payment.module.js';
import { BlockchainModule } from '../blockchain/blockchain.module.js';
import { ExchangeRateModule } from '../exchange-rate/exchange-rate.module.js';

@Module({
  imports: [PrismaModule, PaymentModule, BlockchainModule, ExchangeRateModule],
  controllers: [SettlementController],
  providers: [SettlementService],
  exports: [SettlementService],
})
export class SettlementModule {}
