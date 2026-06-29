import { Controller, Get } from '@nestjs/common';
import { SkipSignature } from '../../common/decorators/skip-signature.decorator.js';
import { HealthReport, HealthService } from './health.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @SkipSignature()
  healthCheck(): Promise<HealthReport> {
    return this.healthService.getHealthReport();
  }
}
