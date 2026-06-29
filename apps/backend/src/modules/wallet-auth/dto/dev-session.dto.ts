import { Role } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class DevSessionDto {
  @IsEnum(Role)
  role!: Role;
}
