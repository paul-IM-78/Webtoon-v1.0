-- Add an explicit agency-admin assignment table so AGENCY_ADMIN users can be
-- scoped to only the agencies they manage.
CREATE TABLE "AgencyAdmin" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "agencyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgencyAdmin_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AgencyAdmin_userId_agencyId_key" ON "AgencyAdmin"("userId", "agencyId");
CREATE INDEX "AgencyAdmin_userId_idx" ON "AgencyAdmin"("userId");
CREATE INDEX "AgencyAdmin_agencyId_idx" ON "AgencyAdmin"("agencyId");

ALTER TABLE "AgencyAdmin" ADD CONSTRAINT "AgencyAdmin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AgencyAdmin" ADD CONSTRAINT "AgencyAdmin_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;
