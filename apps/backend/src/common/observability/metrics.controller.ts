import { Controller, Get, Header } from '@nestjs/common';
import { SkipSignature } from '../decorators/skip-signature.decorator.js';
import { renderPrometheusMetrics } from './metrics.registry.js';

@Controller('metrics')
export class MetricsController {
  @Get()
  @SkipSignature()
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  getMetrics() {
    return renderPrometheusMetrics();
  }
}
