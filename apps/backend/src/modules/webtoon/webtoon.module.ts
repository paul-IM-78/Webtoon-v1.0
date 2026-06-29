import { Module } from '@nestjs/common';
import { WebtoonController } from './webtoon.controller.js';
import { WebtoonService } from './webtoon.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [WebtoonController],
  providers: [WebtoonService],
  exports: [WebtoonService],
})
export class WebtoonModule {}
