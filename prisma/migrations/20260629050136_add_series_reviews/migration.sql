-- CreateTable
CREATE TABLE "SeriesReview" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "seriesId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "content" TEXT,
    "likeCount" INTEGER NOT NULL DEFAULT 0,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeriesReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeriesReviewLike" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SeriesReviewLike_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SeriesReview_seriesId_rating_idx" ON "SeriesReview"("seriesId", "rating");

-- CreateIndex
CREATE INDEX "SeriesReview_seriesId_createdAt_idx" ON "SeriesReview"("seriesId", "createdAt");

-- CreateIndex
CREATE INDEX "SeriesReview_userId_idx" ON "SeriesReview"("userId");

-- CreateIndex
CREATE INDEX "SeriesReview_isHidden_idx" ON "SeriesReview"("isHidden");

-- CreateIndex
CREATE UNIQUE INDEX "SeriesReview_userId_seriesId_key" ON "SeriesReview"("userId", "seriesId");

-- CreateIndex
CREATE INDEX "SeriesReviewLike_reviewId_idx" ON "SeriesReviewLike"("reviewId");

-- CreateIndex
CREATE INDEX "SeriesReviewLike_userId_idx" ON "SeriesReviewLike"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SeriesReviewLike_userId_reviewId_key" ON "SeriesReviewLike"("userId", "reviewId");

-- AddForeignKey
ALTER TABLE "SeriesReview" ADD CONSTRAINT "SeriesReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeriesReview" ADD CONSTRAINT "SeriesReview_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeriesReviewLike" ADD CONSTRAINT "SeriesReviewLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeriesReviewLike" ADD CONSTRAINT "SeriesReviewLike_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "SeriesReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;
