-- CreateEnum
CREATE TYPE "PublicationRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "SeriesPublicationRequest" (
    "id" TEXT NOT NULL,
    "seriesId" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "reviewerId" TEXT,
    "status" "PublicationRequestStatus" NOT NULL DEFAULT 'PENDING',
    "checklist" JSONB,
    "reason" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeriesPublicationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SeriesPublicationRequest_seriesId_idx" ON "SeriesPublicationRequest"("seriesId");

-- CreateIndex
CREATE INDEX "SeriesPublicationRequest_requesterId_idx" ON "SeriesPublicationRequest"("requesterId");

-- CreateIndex
CREATE INDEX "SeriesPublicationRequest_reviewerId_idx" ON "SeriesPublicationRequest"("reviewerId");

-- CreateIndex
CREATE INDEX "SeriesPublicationRequest_status_createdAt_idx" ON "SeriesPublicationRequest"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "SeriesPublicationRequest" ADD CONSTRAINT "SeriesPublicationRequest_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeriesPublicationRequest" ADD CONSTRAINT "SeriesPublicationRequest_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeriesPublicationRequest" ADD CONSTRAINT "SeriesPublicationRequest_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
