import { Module } from '@nestjs/common';
import { WalletAuthController } from './wallet-auth.controller.js';
import { WalletAuthService } from './wallet-auth.service.js';

@Module({
  controllers: [WalletAuthController],
  providers: [WalletAuthService],
})
export class WalletAuthModule {}
