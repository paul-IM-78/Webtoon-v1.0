import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../../common/auth/auth.types.js';

@Injectable()
export class OpsAuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: {
    actor?: AuthenticatedUser;
    action: string;
    targetType: string;
    targetId: string;
    before?: unknown;
    after?: unknown;
    metadata?: unknown;
  }) {
    await this.prisma.opsAuditLog.create({
      data: {
        actorId: input.actor?.id ?? null,
        actorEmail: input.actor?.email ?? null,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        before:
          input.before === undefined
            ? undefined
            : (input.before as Prisma.InputJsonValue),
        after:
          input.after === undefined
            ? undefined
            : (input.after as Prisma.InputJsonValue),
        metadata:
          input.metadata === undefined
            ? undefined
            : (input.metadata as Prisma.InputJsonValue),
      },
    });
  }
}
