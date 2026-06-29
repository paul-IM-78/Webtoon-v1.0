import { IsString, IsEnum, IsOptional, IsNumber } from 'class-validator';
import { PaymentMethod } from '@prisma/client';

/**
 * 에피소드 구매 요청 DTO
 */
export class CreatePaymentDto {
  @IsOptional()
  @IsString()
  userId?: string;

  @IsString()
  episodeId!: string;

  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  @IsOptional()
  @IsString()
  externalTxId?: string;

  @IsOptional()
  @IsNumber()
  amountOverride?: number;
}
