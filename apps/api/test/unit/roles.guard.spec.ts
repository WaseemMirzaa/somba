import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { RolesGuard } from '../../src/common/guards/roles.guard';
import { REPO } from '../../src/config/constants';
import type { PublicUser } from '@somba/contracts';
import { AppError } from '../../src/utils/errors';

function makeContext(user: PublicUser | null, roles?: string[], caps?: string[]): ExecutionContext {
  const reflector = {
    getAllAndOverride: jest.fn((key: string) => {
      if (key === 'roles') return roles;
      if (key === 'capabilities') return caps;
      return undefined;
    }),
  };

  return {
    getHandler: jest.fn().mockReturnValue({}),
    getClass: jest.fn().mockReturnValue({}),
    switchToHttp: jest.fn().mockReturnValue({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard unit', () => {
  let guard: RolesGuard;
  let subAdminPermRepo: { findCapabilities: jest.Mock };

  beforeEach(async () => {
    subAdminPermRepo = {
      findCapabilities: jest.fn().mockResolvedValue([]),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        RolesGuard,
        { provide: Reflector, useValue: new Reflector() },
        { provide: REPO.SUB_ADMIN_PERM, useValue: subAdminPermRepo },
      ],
    }).compile();

    guard = moduleRef.get(RolesGuard);
  });

  describe('super_admin wildcard', () => {
    it('allows super_admin on any role-restricted route', async () => {
      const ctx = makeContext(
        { id: 'usr_superadmin', role: 'super_admin' } as PublicUser,
        ['buyer'],
      );
      // Override reflector on guard to return the expected roles
      const reflector = (guard as unknown as { reflector: Reflector }).reflector;
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: unknown) => {
        if (key === 'roles') return ['buyer'];
        return undefined;
      });

      const result = await guard.canActivate(ctx);
      expect(result).toBe(true);
    });
  });

  describe('buyer lacking approve_seller', () => {
    it('throws RBAC.FORBIDDEN when buyer requires approve_seller capability', async () => {
      const ctx = makeContext(
        { id: 'usr_buyer1', role: 'buyer' } as PublicUser,
        undefined,
        ['approve_seller'],
      );

      const reflector = (guard as unknown as { reflector: Reflector }).reflector;
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: unknown) => {
        if (key === 'capabilities') return ['approve_seller'];
        return undefined;
      });

      await expect(guard.canActivate(ctx)).rejects.toMatchObject({ code: 'RBAC.FORBIDDEN' });
    });
  });

  describe('sub_admin with granted capability', () => {
    it('allows sub_admin who has been granted approve_seller', async () => {
      subAdminPermRepo.findCapabilities.mockResolvedValue(['approve_seller']);

      const ctx = makeContext(
        { id: 'usr_subadmin1', role: 'sub_admin' } as PublicUser,
        undefined,
        ['approve_seller'],
      );

      const reflector = (guard as unknown as { reflector: Reflector }).reflector;
      jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: unknown) => {
        if (key === 'capabilities') return ['approve_seller'];
        return undefined;
      });

      const result = await guard.canActivate(ctx);
      expect(result).toBe(true);
    });
  });
});
