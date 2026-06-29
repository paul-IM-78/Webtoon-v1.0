type Labels = Record<string, string | number | boolean | null | undefined>;

interface CounterSample {
  name: string;
  help: string;
  labels: Labels;
  value: number;
}

interface HistogramSample {
  name: string;
  help: string;
  labels: Labels;
  values: number[];
}

const counters = new Map<string, CounterSample>();
const histograms = new Map<string, HistogramSample>();

function labelsKey(labels: Labels) {
  return Object.entries(labels)
    .filter(([, value]) => value !== undefined && value !== null)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join(',');
}

function sampleKey(name: string, labels: Labels) {
  return `${name}{${labelsKey(labels)}}`;
}

function sanitizeLabelValue(value: string | number | boolean | null | undefined) {
  return String(value ?? 'unknown')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n');
}

function formatLabels(labels: Labels) {
  const entries = Object.entries(labels).filter(
    ([, value]) => value !== undefined && value !== null,
  );

  if (entries.length === 0) return '';

  return `{${entries
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}="${sanitizeLabelValue(value)}"`)
    .join(',')}}`;
}

export function incrementCounter(
  name: string,
  help: string,
  labels: Labels = {},
  amount = 1,
) {
  const key = sampleKey(name, labels);
  const existing = counters.get(key);

  if (existing) {
    existing.value += amount;
    return;
  }

  counters.set(key, { name, help, labels, value: amount });
}

export function observeHistogram(
  name: string,
  help: string,
  labels: Labels,
  value: number,
) {
  const key = sampleKey(name, labels);
  const existing = histograms.get(key);

  if (existing) {
    existing.values.push(value);
    return;
  }

  histograms.set(key, { name, help, labels, values: [value] });
}

export function recordHttpRequest(input: {
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
}) {
  const statusClass = `${Math.floor(input.statusCode / 100)}xx`;
  const labels = {
    method: input.method,
    route: input.route,
    status_class: statusClass,
  };

  incrementCounter(
    'ktoon_http_requests_total',
    'Total HTTP requests handled by the API.',
    labels,
  );
  observeHistogram(
    'ktoon_http_request_duration_ms',
    'HTTP request duration in milliseconds.',
    labels,
    input.durationMs,
  );
}

export function renderPrometheusMetrics() {
  const lines: string[] = [
    '# HELP ktoon_process_uptime_seconds Process uptime in seconds.',
    '# TYPE ktoon_process_uptime_seconds gauge',
    `ktoon_process_uptime_seconds ${Math.round(process.uptime())}`,
  ];

  const emittedCounters = new Set<string>();
  for (const sample of counters.values()) {
    if (!emittedCounters.has(sample.name)) {
      lines.push(`# HELP ${sample.name} ${sample.help}`);
      lines.push(`# TYPE ${sample.name} counter`);
      emittedCounters.add(sample.name);
    }
    lines.push(`${sample.name}${formatLabels(sample.labels)} ${sample.value}`);
  }

  const emittedHistograms = new Set<string>();
  for (const sample of histograms.values()) {
    if (!emittedHistograms.has(sample.name)) {
      lines.push(`# HELP ${sample.name} ${sample.help}`);
      lines.push(`# TYPE ${sample.name} summary`);
      emittedHistograms.add(sample.name);
    }

    const sorted = [...sample.values].sort((left, right) => left - right);
    const count = sorted.length;
    const sum = sorted.reduce((total, value) => total + value, 0);
    const quantiles = [
      ['0.5', sorted[Math.floor((count - 1) * 0.5)]],
      ['0.9', sorted[Math.floor((count - 1) * 0.9)]],
      ['0.99', sorted[Math.floor((count - 1) * 0.99)]],
    ] as const;

    for (const [quantile, value] of quantiles) {
      lines.push(
        `${sample.name}${formatLabels({ ...sample.labels, quantile })} ${value ?? 0}`,
      );
    }
    lines.push(`${sample.name}_count${formatLabels(sample.labels)} ${count}`);
    lines.push(`${sample.name}_sum${formatLabels(sample.labels)} ${sum}`);
  }

  return `${lines.join('\n')}\n`;
}

export function resetMetricsForTest() {
  counters.clear();
  histograms.clear();
}

