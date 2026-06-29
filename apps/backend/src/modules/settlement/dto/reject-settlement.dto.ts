import { IsString, MinLength } from 'class-validator';

export class RejectSettlementDto {
  @IsString()
  actorId!: string;

  @IsString()
  @MinLength(3)
  reason!: string;
}
