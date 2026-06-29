import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { OpsAuditService } from './ops-audit.service.js';
import { OpsController } from './ops.controller.js';
import { OpsService } from './ops.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [OpsController],
  providers: [OpsService, OpsAuditService],
  exports: [OpsService, OpsAuditService],
})
export class OpsModule {}
