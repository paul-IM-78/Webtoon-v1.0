-- CreateEnum
CREATE TYPE "UpdateDay" AS ENUM ('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN', 'IRREGULAR');

-- AlterTable
ALTER TABLE "Series"
  ADD COLUMN "slug" TEXT,
  ADD COLUMN "shortDescription" TEXT,
  ADD COLUMN "bannerImageUrl" TEXT,
  ADD COLUMN "ageRating" TEXT,
  ADD COLUMN "updateDay" "UpdateDay",
  ADD COLUMN "viewCount" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN "likeCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "favoriteCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "ratingAverage" DECIMAL(3,2) NOT NULL DEFAULT 0,
  ADD COLUMN "ratingCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "isFeatured" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "isWaitFree" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "seoTitle" TEXT,
  ADD COLUMN "seoDescription" TEXT;

-- Backfill slug for existing rows before enforcing NOT NULL and UNIQUE.
WITH slug_source AS (
  SELECT
    "id",
    COALESCE(
      NULLIF(
        REGEXP_REPLACE(
          REGEXP_REPLACE(LOWER("title"), '[^a-z0-9]+', '-', 'g'),
          '(^-|-$)',
          '',
          'g'
        ),
        ''
      ),
      'series'
    ) AS "baseSlug"
  FROM "Series"
),
deduped AS (
  SELECT
    "id",
    "baseSlug",
    ROW_NUMBER() OVER (PARTITION BY "baseSlug" ORDER BY "id") AS "slugRank"
  FROM slug_source
)
UPDATE "Series"
SET "slug" = CASE
  WHEN deduped."slugRank" = 1 THEN deduped."baseSlug"
  ELSE deduped."baseSlug" || '-' || deduped."slugRank"
END
FROM deduped
WHERE "Series"."id" = deduped."id";

UPDATE "Series"
SET
  "shortDescription" = COALESCE("shortDescription", LEFT(COALESCE("description", "title"), 160)),
  "bannerImageUrl" = COALESCE("bannerImageUrl", "coverImageUrl"),
  "seoTitle" = COALESCE("seoTitle", "title"),
  "seoDescription" = COALESCE("seoDescription", LEFT(COALESCE("description", "title"), 160));

ALTER TABLE "Series"
  ALTER COLUMN "slug" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Series_slug_key" ON "Series"("slug");
CREATE INDEX "Series_updateDay_idx" ON "Series"("updateDay");
CREATE INDEX "Series_isFeatured_idx" ON "Series"("isFeatured");
CREATE INDEX "Series_isWaitFree_idx" ON "Series"("isWaitFree");
CREATE INDEX "Series_viewCount_idx" ON "Series"("viewCount");
CREATE INDEX "Series_ratingAverage_idx" ON "Series"("ratingAverage");
