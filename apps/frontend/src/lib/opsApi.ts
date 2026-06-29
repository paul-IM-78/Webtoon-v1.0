import { apiUrl } from "@/lib/api";
import { authHeaders, type AuthSession } from "@/lib/auth";

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export interface OpsTransaction {
  id: string;
  type: string;
  status: string;
  walletAddress: string;
  payload: Record<string, unknown> | null;
  txHash: string | null;
  onchainVerified: boolean;
  blockSlot: string | null;
  confirmedAt: string | null;
  retryCount: number;
  maxRetries: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WatchdogRun {
  id: string;
  type: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  status: "SUCCESS" | "FAILED";
  summary: Record<string, number | string>;
  error?: string;
  triggeredBy?: string;
}

export type OpsAlertStatus =
  | "OPEN"
  | "ACKNOWLEDGED"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "DISMISSED";

export type OpsAlertSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface OpsAlert {
  id: string;
  source: string;
  refId: string | null;
  title: string;
  severity: OpsAlertSeverity;
  status: OpsAlertStatus;
  assignee: string | null;
  notes: string | null;
  details: Record<string, unknown> | null;
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OpsAuditLog {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  targetType: string;
  targetId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface StripeWebhookFailure {
  id: string;
  method: string;
  status: string;
  amount: string;
  externalTxId: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    email: string;
    nickname: string;
  };
  episode?: {
    title: string;
    series?: {
      title: string;
    };
  };
  opsAlert?: OpsAlert | null;
}

export interface VerificationResult {
  transactionId: string;
  txHash: string;
  verified: boolean;
  confirmationStatus: string | null;
  blockSlot: number | null;
  blockTime: number | null;
  error?: string;
  verifiedAt: string;
}

export interface OpsTransactionDetail {
  transaction: OpsTransaction;
  alerts: OpsAlert[];
  auditLogs: OpsAuditLog[];
  diagnostics: {
    canRetry: boolean;
    hasTxHash: boolean;
    retriesRemaining: number;
    payloadKeys: string[];
  };
}

export interface OpsSettings {
  watchdog: {
    staleThresholdMinutes: number;
    retryingExtraMinutes: number;
    scanLimit: number;
  };
  retryPolicy: {
    maxRetries: number;
    bullmqAttempts: number;
    backoffInitialDelayMs: number;
  };
  alertRules: {
    autoCreateAlerts: boolean;
    solanaFailureSeverity: OpsAlertSeverity;
    solanaRetryingSeverity: OpsAlertSeverity;
    webhookFailureSeverity: OpsAlertSeverity;
  };
  webhookPolicy: {
    retryFailedWebhooks: boolean;
    maxRetryAttempts: number;
    retryDelayMinutes: number;
    ignoredEventTypes: string[];
  };
}

async function fetchOps<T>(session: AuthSession, path: string, init?: RequestInit) {
  const response = await fetch(apiUrl(path), {
    ...init,
    headers: {
      ...authHeaders(session),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(`${path} failed with ${response.status}`);
  }

  return (await response.json()) as ApiEnvelope<T>;
}

export async function getFailedTransactions(session: AuthSession) {
  return fetchOps<OpsTransaction[]>(session, "/transactions/ops/failures?limit=30");
}

export async function retryTransaction(session: AuthSession, id: string) {
  return fetchOps<OpsTransaction>(session, `/transactions/${id}/retry`, {
    method: "POST",
  });
}

export async function verifySolanaTransaction(session: AuthSession, id: string) {
  return fetchOps<VerificationResult>(session, `/blockchain/verify/${id}`);
}

export async function getTransactionOpsDetail(session: AuthSession, id: string) {
  return fetchOps<OpsTransactionDetail>(session, `/transactions/ops/${id}/detail`);
}

export async function getWatchdogRuns(session: AuthSession) {
  return fetchOps<WatchdogRun[]>(session, "/scheduler/watchdog/runs");
}

export async function triggerWatchdog(session: AuthSession) {
  return fetchOps<{
    processing: { scanned: number; recovered: number };
    retrying: { scanned: number; recovered: number };
  }>(session, "/scheduler/watchdog/trigger", { method: "POST" });
}

export async function getStripeWebhookFailures(session: AuthSession) {
  return fetchOps<StripeWebhookFailure[]>(
    session,
    "/payments/webhooks/stripe/failures?limit=30",
  );
}

export async function getOpsAlerts(session: AuthSession) {
  return fetchOps<OpsAlert[]>(session, "/ops/alerts");
}

export async function updateOpsAlert(
  session: AuthSession,
  id: string,
  input: {
    status?: OpsAlertStatus;
    severity?: OpsAlertSeverity;
    assignee?: string | null;
    notes?: string | null;
  },
) {
  return fetchOps<OpsAlert>(session, `/ops/alerts/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function acknowledgeOpsAlert(session: AuthSession, id: string) {
  return fetchOps<OpsAlert>(session, `/ops/alerts/${id}/ack`, {
    method: "POST",
  });
}

export async function updateStripeWebhookOps(
  session: AuthSession,
  paymentId: string,
  input: {
    status?: OpsAlertStatus;
    severity?: OpsAlertSeverity;
    assignee?: string | null;
    notes?: string | null;
  },
) {
  return fetchOps<OpsAlert>(
    session,
    `/payments/webhooks/stripe/failures/${paymentId}/ops`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
}

export async function getOpsAuditLogs(
  session: AuthSession,
  params?: { targetType?: string; targetId?: string },
) {
  const searchParams = new URLSearchParams();
  if (params?.targetType) searchParams.set("targetType", params.targetType);
  if (params?.targetId) searchParams.set("targetId", params.targetId);
  const query = searchParams.toString();
  return fetchOps<OpsAuditLog[]>(
    session,
    `/ops/audit-logs${query ? `?${query}` : ""}`,
  );
}

export async function getOpsSettings(session: AuthSession) {
  return fetchOps<OpsSettings>(session, "/ops/settings");
}

export async function updateOpsSettings(
  session: AuthSession,
  settings: Partial<OpsSettings>,
) {
  return fetchOps<OpsSettings>(session, "/ops/settings", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });
}
