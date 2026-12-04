import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { JwtAuthGuard } from './jwt-auth.guard';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

describe('JwtAuthGuard', () => {
  const context = {
    getHandler: () => 'handler',
    getClass: () => 'controller',
  } as unknown as ExecutionContext;
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: JwtAuthGuard;
  let passportCanActivate: jest.SpyInstance;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    guard = new JwtAuthGuard(reflector as unknown as Reflector);
    // базова реалізація passport-jwt — замінюємо, щоб не перевіряти токен
    passportCanActivate = jest
      .spyOn(AuthGuard('jwt').prototype, 'canActivate')
      .mockReturnValue(true);
  });

  afterEach(() => jest.restoreAllMocks());

  it('пропускає @Public() маршрут без перевірки токена', () => {
    reflector.getAllAndOverride.mockReturnValue(true);

    expect(guard.canActivate(context)).toBe(true);
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(IS_PUBLIC_KEY, [
      'handler',
      'controller',
    ]);
    expect(passportCanActivate).not.toHaveBeenCalled();
  });

  it('делегує перевірку токена passport для захищених маршрутів', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    guard.canActivate(context);

    expect(passportCanActivate).toHaveBeenCalledWith(context);
  });
});
