CREATE TYPE "OpsAlertSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

CREATE TYPE "OpsAlertStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'DISMISSED');

CREATE TABLE "OpsAlert" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "refId" TEXT,
    "title" TEXT NOT NULL,
    "severity" "OpsAlertSeverity" NOT NULL DEFAULT 'HIGH',
    "status" "OpsAlertStatus" NOT NULL DEFAULT 'OPEN',
    "assignee" TEXT,
    "notes" TEXT,
    "details" JSONB,
    "acknowledgedBy" TEXT,
    "acknowledgedAt" TIMESTAMP(3),
    "resolvedBy" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OpsAlert_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WatchdogRun" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3) NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "summary" JSONB NOT NULL,
    "error" TEXT,
    "triggeredBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WatchdogRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OpsAuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "actorEmail" TEXT,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpsAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OpsAlert_source_refId_key" ON "OpsAlert"("source", "refId");
CREATE INDEX "OpsAlert_source_idx" ON "OpsAlert"("source");
CREATE INDEX "OpsAlert_status_idx" ON "OpsAlert"("status");
CREATE INDEX "OpsAlert_severity_idx" ON "OpsAlert"("severity");
CREATE INDEX "OpsAlert_updatedAt_idx" ON "OpsAlert"("updatedAt");
CREATE INDEX "WatchdogRun_finishedAt_idx" ON "WatchdogRun"("finishedAt");
CREATE INDEX "WatchdogRun_status_idx" ON "WatchdogRun"("status");
CREATE INDEX "OpsAuditLog_targetType_targetId_idx" ON "OpsAuditLog"("targetType", "targetId");
CREATE INDEX "OpsAuditLog_actorId_idx" ON "OpsAuditLog"("actorId");
CREATE INDEX "OpsAuditLog_createdAt_idx" ON "OpsAuditLog"("createdAt");
