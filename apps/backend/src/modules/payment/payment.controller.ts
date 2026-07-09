import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  BadRequestException,
  Headers,
  Param,
  Query,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { PaymentService } from './payment.service.js';
import { CreatePaymentDto } from './dto/create-payment.dto.js';
import type { Payment } from '@prisma/client';
import type { OpsAlertSeverity, OpsAlertStatus } from '@prisma/client';
import { ConfirmExternalPaymentDto } from './dto/confirm-external-payment.dto.js';
import { RefundPaymentDto } from './dto/refund-payment.dto.js';
import { AuthGuard } from '../../common/auth/auth.guard.js';
import { CurrentUser } from '../../common/auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { RolesGuard } from '../../common/auth/roles.guard.js';

/**
 * PaymentController - payment management API
 *
 * Endpoints:
 *   POST /payments/purchase        - purchase episode
 *   GET  /payments/history/:userId - payment history
 *   GET  /payments/stats           - payment stats
 *   GET  /payments/:id             - payment detail
 */
@Controller('payments')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post('purchase')
  @HttpCode(HttpStatus.CREATED)
  async purchaseEpisode(@Body() dto: CreatePaymentDto): Promise<{
    success: boolean;
    data: {
      payment: Payment;
      ktnTransactionId: string | null;
      checkoutUrl: string | null;
      clientSecret: string | null;
      pix: {
        key: string;
        receiverName: string | null;
        reference: string;
      } | null;
    };
  }> {
    if (!dto.userId) {
      throw new BadRequestException('userId is required for legacy purchase.');
    }

    const result = await this.paymentService.purchaseEpisode(
      dto.userId,
      dto.episodeId,
      dto.method,
    );

    return {
      success: true,
      data: {
        payment: result.payment,
        ktnTransactionId: result.ktnTransaction?.id ?? null,
        checkoutUrl: result.checkoutUrl,
        clientSecret: result.clientSecret,
        pix: result.pix,
      },
    };
  }

  @Post('purchase/me')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async purchaseMyEpisode(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreatePaymentDto,
  ): Promise<{
    success: boolean;
    data: {
      payment: Payment;
      ktnTransactionId: string | null;
      checkoutUrl: string | null;
      clientSecret: string | null;
      pix: {
        key: string;
        receiverName: string | null;
        reference: string;
      } | null;
    };
  }> {
    const result = await this.paymentService.purchaseEpisode(
      user.id,
      dto.episodeId,
      dto.method,
    );

    return {
      success: true,
      data: {
        payment: result.payment,
        ktnTransactionId: result.ktnTransaction?.id ?? null,
        checkoutUrl: result.checkoutUrl,
        clientSecret: result.clientSecret,
        pix: result.pix,
      },
    };
  }

  @Post('confirm-external')
  async confirmExternalPayment(@Body() dto: ConfirmExternalPaymentDto): Promise<{
    success: boolean;
    data: Payment;
  }> {
    const payment = await this.paymentService.confirmExternalPayment(dto);
    return { success: true, data: payment };
  }

  @Post('webhooks/stripe')
  @HttpCode(HttpStatus.OK)
  async handleStripeWebhook(
    @Body() body: unknown,
    @Headers('stripe-signature') signature: string | undefined,
    @Req() request: { rawBody?: Buffer },
  ): Promise<{
    received: boolean;
    data: unknown;
  }> {
    const data = await this.paymentService.handleStripeWebhook(
      body,
      signature,
      request.rawBody,
    );
    return { received: true, data };
  }

  @Post(':id/refund')
  async refundPayment(
    @Param('id') id: string,
    @Body() dto: RefundPaymentDto,
  ): Promise<{
    success: boolean;
    data: {
      payment: Payment;
      ktnTransactionId: string | null;
      externalRefundId: string | null;
    };
  }> {
    const result = await this.paymentService.refundPayment(id, dto);
    return {
      success: true,
      data: {
        payment: result.payment,
        ktnTransactionId: result.ktnTransaction?.id ?? null,
        externalRefundId: result.externalRefundId,
      },
    };
  }

  @Get('stats')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async getStats(): Promise<{
    success: boolean;
    data: Record<string, number>;
  }> {
    const stats = await this.paymentService.getPaymentStats();
    return { success: true, data: stats };
  }

  @Get('webhooks/stripe/failures')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async getStripeWebhookFailures(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    const failures = await this.paymentService.getStripeWebhookFailures({
      limit: limit ? parseInt(limit, 10) : 25,
      offset: offset ? parseInt(offset, 10) : 0,
    });

    return { success: true, data: failures };
  }

  @Patch('webhooks/stripe/failures/:id/ops')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  async updateStripeWebhookFailureOps(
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
    const alert = await this.paymentService.updateStripeWebhookFailureOps(
      id,
      body,
      user,
    );
    return { success: true, data: alert };
  }

  @Get('history/me')
  @UseGuards(AuthGuard)
  async getMyPaymentHistory(
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<{
    success: boolean;
    data: unknown;
  }> {
    const payments = await this.paymentService.getPaymentHistory(user.id, {
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : undefined,
    });
    return { success: true, data: this.toJsonSafe(payments) };
  }

  @Get('history/:userId')
  async getPaymentHistory(
    @Param('userId') userId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<{
    success: boolean;
    data: unknown;
  }> {
    const payments = await this.paymentService.getPaymentHistory(userId, {
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : undefined,
    });
    return { success: true, data: this.toJsonSafe(payments) };
  }

  @Get(':id')
  async getPaymentById(@Param('id') id: string): Promise<{
    success: boolean;
    data: unknown;
  }> {
    const payment = await this.paymentService.getPaymentById(id);
    return { success: true, data: this.toJsonSafe(payment) };
  }

  private toJsonSafe(value: unknown) {
    return JSON.parse(
      JSON.stringify(value, (_key, item) =>
        typeof item === 'bigint' ? item.toString() : item,
      ),
    );
  }
}
