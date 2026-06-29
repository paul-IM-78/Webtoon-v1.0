import {
  incrementCounter,
  observeHistogram,
  recordHttpRequest,
  renderPrometheusMetrics,
  resetMetricsForTest,
} from './metrics.registry.js';

describe('metrics registry', () => {
  beforeEach(() => {
    resetMetricsForTest();
  });

  it('renders counters and HTTP summaries in Prometheus text format', () => {
    incrementCounter('ktoon_test_events_total', 'Test events.', {
      result: 'ok',
    });
    observeHistogram(
      'ktoon_test_duration_ms',
      'Test duration.',
      { operation: 'unit' },
      42,
    );
    recordHttpRequest({
      method: 'GET',
      route: '/health',
      statusCode: 200,
      durationMs: 7,
    });

    const metrics = renderPrometheusMetrics();

    expect(metrics).toContain('# TYPE ktoon_test_events_total counter');
    expect(metrics).toContain('ktoon_test_events_total{result="ok"} 1');
    expect(metrics).toContain('ktoon_test_duration_ms_count{operation="unit"} 1');
    expect(metrics).toContain(
      'ktoon_http_requests_total{method="GET",route="/health",status_class="2xx"} 1',
    );
  });
});

