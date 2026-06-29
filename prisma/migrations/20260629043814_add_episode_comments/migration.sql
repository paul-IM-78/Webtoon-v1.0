-- CreateTable
CREATE TABLE "EpisodeComment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "episodeId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "likeCount" INTEGER NOT NULL DEFAULT 0,
    "isHidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EpisodeComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EpisodeCommentLike" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EpisodeCommentLike_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EpisodeComment_episodeId_createdAt_idx" ON "EpisodeComment"("episodeId", "createdAt");

-- CreateIndex
CREATE INDEX "EpisodeComment_userId_idx" ON "EpisodeComment"("userId");

-- CreateIndex
CREATE INDEX "EpisodeComment_isHidden_idx" ON "EpisodeComment"("isHidden");

-- CreateIndex
CREATE INDEX "EpisodeCommentLike_commentId_idx" ON "EpisodeCommentLike"("commentId");

-- CreateIndex
CREATE INDEX "EpisodeCommentLike_userId_idx" ON "EpisodeCommentLike"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EpisodeCommentLike_userId_commentId_key" ON "EpisodeCommentLike"("userId", "commentId");

-- AddForeignKey
ALTER TABLE "EpisodeComment" ADD CONSTRAINT "EpisodeComment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EpisodeComment" ADD CONSTRAINT "EpisodeComment_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EpisodeCommentLike" ADD CONSTRAINT "EpisodeCommentLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EpisodeCommentLike" ADD CONSTRAINT "EpisodeCommentLike_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "EpisodeComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
