import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AgencyWorkbenchController } from './agency-workbench.controller.js';
import { AgencyWorkbenchService } from './agency-workbench.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [AgencyWorkbenchController],
  providers: [AgencyWorkbenchService],
})
export class AgencyModule {}
