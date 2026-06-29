import { IsString } from 'class-validator';

export class ApproveSettlementDto {
  @IsString()
  actorId!: string;
}
