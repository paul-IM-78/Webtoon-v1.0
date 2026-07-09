import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PublicationRequestStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { OpsAuditService } from '../ops/ops-audit.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';
import type { ReviewPublicationDto } from './dto/artist-episode.dto.js';
import {
  publicationRequestInclude,
  type PublicationRequestRecord,
} from './artist-episode.service.js';

@Injectable()
export class AdminPublicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly opsAudit: OpsAuditService,
  ) {}

  async list(status?: PublicationRequestStatus) {
    const requests = await this.prisma.seriesPublicationRequest.findMany({
      where: status ? { status } : undefined,
      include: publicationRequestInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return requests.map((request) => this.formatRequest(request));
  }

  async get(requestId: string) {
    const request = await this.prisma.seriesPublicationRequest.findUnique({
      where: { id: requestId },
      include: publicationRequestInclude,
    });
    if (!request) throw new NotFoundException('Publication request not found.');

    const auditLogs = await this.prisma.opsAuditLog.findMany({
      where: {
        targetType: 'SeriesPublicationRequest',
        targetId: request.id,
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return {
      ...this.formatRequest(request),
      auditLogs: auditLogs.map((log) => ({
        id: log.id,
        actorId: log.actorId,
        actorEmail: log.actorEmail,
        action: log.action,
        before: log.before,
        after: log.after,
        metadata: log.metadata,
        createdAt: log.createdAt.toISOString(),
      })),
    };
  }

  async approve(
    reviewer: AuthenticatedUser,
    requestId: string,
    payload: ReviewPublicationDto,
  ) {
    const request = await this.getPendingRequest(requestId);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.series.update({
        where: { id: request.seriesId },
        data: { status: 'ONGOING' },
      });

      return tx.seriesPublicationRequest.update({
        where: { id: requestId },
        data: {
          status: 'APPROVED',
          reviewerId: reviewer.id,
          reason: payload.reason?.trim() || null,
          reviewedAt: new Date(),
        },
        include: publicationRequestInclude,
      });
    });

    await this.opsAudit.record({
      actor: reviewer,
      action: 'admin.publication_request.approve',
      targetType: 'SeriesPublicationRequest',
      targetId: requestId,
      before: this.auditRequestSnapshot(request),
      after: this.auditRequestSnapshot(updated),
      metadata: {
        seriesId: updated.series.id,
        seriesTitle: updated.series.title,
        artistGroupId: updated.series.artistGroup.id,
      },
    });

    return this.formatRequest(updated);
  }

  async reject(
    reviewer: AuthenticatedUser,
    requestId: string,
    payload: ReviewPublicationDto,
  ) {
    const reason = payload.reason?.trim();
    if (!reason) {
      throw new BadRequestException('Reject reason is required.');
    }

    const request = await this.getPendingRequest(requestId);

    const updated = await this.prisma.seriesPublicationRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        reviewerId: reviewer.id,
        reason,
        reviewedAt: new Date(),
      },
      include: publicationRequestInclude,
    });

    await this.opsAudit.record({
      actor: reviewer,
      action: 'admin.publication_request.reject',
      targetType: 'SeriesPublicationRequest',
      targetId: requestId,
      before: this.auditRequestSnapshot(request),
      after: this.auditRequestSnapshot(updated),
      metadata: {
        seriesId: updated.series.id,
        seriesTitle: updated.series.title,
        artistGroupId: updated.series.artistGroup.id,
      },
    });

    return this.formatRequest(updated);
  }

  private async getPendingRequest(requestId: string) {
    const request = await this.prisma.seriesPublicationRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) throw new NotFoundException('Publication request not found.');
    if (request.status !== 'PENDING') {
      throw new BadRequestException('Only pending publication requests can be reviewed.');
    }

    return request;
  }

  private formatRequest(request: PublicationRequestRecord) {
    return {
      id: request.id,
      status: request.status,
      reason: request.reason,
      reviewedAt: request.reviewedAt?.toISOString() ?? null,
      createdAt: request.createdAt.toISOString(),
      updatedAt: request.updatedAt.toISOString(),
      series: request.series,
      requester: request.requester,
      reviewer: request.reviewer,
      checklist: request.checklist,
    };
  }

  private auditRequestSnapshot(request: {
    id: string;
    seriesId: string;
    requesterId: string;
    reviewerId: string | null;
    status: string;
    reason: string | null;
    reviewedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: request.id,
      seriesId: request.seriesId,
      requesterId: request.requesterId,
      reviewerId: request.reviewerId,
      status: request.status,
      reason: request.reason,
      reviewedAt: request.reviewedAt?.toISOString() ?? null,
      createdAt: request.createdAt.toISOString(),
      updatedAt: request.updatedAt.toISOString(),
    };
  }
}
