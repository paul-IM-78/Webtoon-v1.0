import { Module } from '@nestjs/common';
import { WebtoonController } from './webtoon.controller.js';
import { WebtoonService } from './webtoon.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthModule } from '../../common/auth/auth.module.js';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [WebtoonController],
  providers: [WebtoonService],
  exports: [WebtoonService],
})
export class WebtoonModule {}
