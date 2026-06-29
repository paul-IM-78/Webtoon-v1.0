import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaymentStatus } from '@prisma/client';

export class ConfirmExternalPaymentDto {
  @IsString()
  externalTxId!: string;

  @IsIn(['COMPLETED', 'FAILED'])
  status!: Extract<PaymentStatus, 'COMPLETED' | 'FAILED'>;

  @IsOptional()
  @IsString()
  pixEndToEndId?: string;
}
