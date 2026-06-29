import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  CreateWalletNonceDto,
  VerifyWalletDto,
} from './dto/wallet-auth.dto.js';
import { DevSessionDto } from './dto/dev-session.dto.js';
import { WalletAuthService } from './wallet-auth.service.js';

@Controller('wallet-auth')
export class WalletAuthController {
  constructor(private readonly walletAuthService: WalletAuthService) {}

  @Post('nonce')
  @HttpCode(HttpStatus.CREATED)
  async createNonce(@Body() dto: CreateWalletNonceDto) {
    const data = await this.walletAuthService.createNonce(dto.walletAddress);
    return { success: true, data };
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  async verifyWallet(@Body() dto: VerifyWalletDto) {
    const data = await this.walletAuthService.verifyWallet(dto);
    return { success: true, data };
  }

  @Post('dev-session')
  @HttpCode(HttpStatus.OK)
  async createDevSession(@Body() dto: DevSessionDto) {
    const data = await this.walletAuthService.createDevSession(dto.role);
    return { success: true, data };
  }
}
