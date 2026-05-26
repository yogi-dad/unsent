import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

jest.mock('firebase-admin', () => ({
  apps: [],
  initializeApp: jest.fn(),
  credential: { cert: jest.fn().mockReturnValue({}) },
  auth: jest.fn(() => ({
    verifyIdToken: jest.fn().mockResolvedValue({ uid: 'firebase-uid-abc' }),
  })),
}));

import { FirebaseAuthGuard } from './auth.guard';

function makeContext(authHeader?: string): ExecutionContext {
  const request: Record<string, unknown> = {
    headers: authHeader ? { authorization: authHeader } : {},
  };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('FirebaseAuthGuard', () => {
  let guard: FirebaseAuthGuard;
  const pepper = 'test-pepper';

  beforeEach(() => {
    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'UID_PEPPER') return pepper;
        if (key === 'FIREBASE_PROJECT_ID') return 'test-project';
        if (key === 'FIREBASE_CLIENT_EMAIL') return 'test@test.com';
        if (key === 'FIREBASE_PRIVATE_KEY') return 'fake-key';
        return undefined;
      }),
    } as unknown as ConfigService;
    guard = new FirebaseAuthGuard(configService);
  });

  it('attaches hashedUid to request when token is valid', async () => {
    const ctx = makeContext('Bearer valid-token');
    const result = await guard.canActivate(ctx);
    const req = ctx.switchToHttp().getRequest() as Record<string, unknown>;
    const expected = crypto
      .createHash('sha256')
      .update('firebase-uid-abc' + pepper)
      .digest('hex');
    expect(result).toBe(true);
    expect(req.hashedUid).toBe(expected);
  });

  it('throws UnauthorizedException when no token provided', async () => {
    const ctx = makeContext();
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException when Authorization header is malformed', async () => {
    const ctx = makeContext('NotBearer token');
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });
});
