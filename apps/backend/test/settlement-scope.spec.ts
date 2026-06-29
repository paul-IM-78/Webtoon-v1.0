import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, jest } from '@jest/globals';
import type { AuthenticatedUser } from '../src/common/auth/auth.types.js';
import { SettlementService } from '../src/modules/settlement/settlement.service.js';

const agencyAdmin: AuthenticatedUser = {
  id: 'agency-admin-user',
  email: 'agency-admin@ktoon.test',
  nickname: 'Agency Admin',
  role: 'AGENCY_ADMIN',
  walletAddress: null,
};

const superAdmin: AuthenticatedUser = {
  id: 'super-admin-user',
  email: 'super-admin@ktoon.test',
  nickname: 'Super Admin',
  role: 'SUPER_ADMIN',
  walletAddress: null,
};

function createService() {
  const prisma = {
    agencyAdmin: {
      findMany: jest.fn(),
    },
    settlement: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const service = new SettlementService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
  );

  return { prisma, service };
}

describe('Settlement agency scope', () => {
  it('filters agency admin settlement lists to assigned agencies', async () => {
    const { prisma, service } = createService();
    prisma.agencyAdmin.findMany.mockResolvedValue([{ agencyId: 'agency-a' }]);
    prisma.settlement.findMany.mockResolvedValue([]);

    await service.getSettlements({ actor: agencyAdmin });

    expect(prisma.settlement.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { agencyId: { in: ['agency-a'] } },
      }),
    );
  });

  it('rejects agency admin requests for a foreign agency', async () => {
    const { prisma, service } = createService();
    prisma.agencyAdmin.findMany.mockResolvedValue([{ agencyId: 'agency-a' }]);

    await expect(
      service.getSettlements({
        actor: agencyAdmin,
        agencyId: 'agency-b',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.settlement.findMany).not.toHaveBeenCalled();
  });

  it('keeps super admin settlement queries global', async () => {
    const { prisma, service } = createService();
    prisma.settlement.findMany.mockResolvedValue([]);

    await service.getSettlements({ actor: superAdmin });

    expect(prisma.agencyAdmin.findMany).not.toHaveBeenCalled();
    expect(prisma.settlement.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: {} }),
    );
  });

  it('blocks agency admin actions against foreign settlements', async () => {
    const { prisma, service } = createService();
    prisma.agencyAdmin.findMany.mockResolvedValue([{ agencyId: 'agency-a' }]);
    prisma.settlement.findUnique.mockResolvedValue({
      id: 'settlement-b',
      agencyId: 'agency-b',
      status: 'PENDING',
      payouts: [],
    });

    await expect(
      service.approveSettlement(
        'settlement-b',
        { actorId: agencyAdmin.id },
        agencyAdmin,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.settlement.update).not.toHaveBeenCalled();
  });
});
