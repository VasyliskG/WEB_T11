import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { Role } from '../../users/enums/role.enum';

function contextWithUser(user?: { role: Role }): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  it('пропускає маршрут без @Roles()', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(contextWithUser())).toBe(true);
  });

  it('пропускає користувача з дозволеною роллю', () => {
    reflector.getAllAndOverride.mockReturnValue([
      Role.ADMIN,
      Role.STORE_MANAGER,
    ]);
    expect(
      guard.canActivate(contextWithUser({ role: Role.STORE_MANAGER })),
    ).toBe(true);
  });

  it('викидає ForbiddenException для недостатньої ролі', () => {
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);
    expect(() =>
      guard.canActivate(contextWithUser({ role: Role.CUSTOMER })),
    ).toThrow(ForbiddenException);
  });

  it('викидає ForbiddenException, якщо req.user відсутній', () => {
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);
    expect(() => guard.canActivate(contextWithUser())).toThrow(
      ForbiddenException,
    );
  });
});
