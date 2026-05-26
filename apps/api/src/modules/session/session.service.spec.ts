import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SessionService } from './session.service';
import { PrismaService } from '../../prisma/prisma.service';

const mockPrisma = {
  anonymousUser: {
    upsert: jest.fn(),
  },
  session: {
    upsert: jest.fn(),
  },
};

const mockConfig = {
  get: jest.fn((key: string) => {
    if (key === 'SESSION_TTL_HOURS') return 24;
    return undefined;
  }),
};

describe('SessionService', () => {
  let service: SessionService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        SessionService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();
    service = module.get(SessionService);
    jest.clearAllMocks();
  });

  it('upserts user and session, returns sessionId and entryCount', async () => {
    const userId = 'user-uuid-123';
    const hashedUid = 'hashed-abc';
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    mockPrisma.anonymousUser.upsert.mockResolvedValue({ id: userId });
    mockPrisma.session.upsert.mockResolvedValue({
      id: userId,
      expiresAt,
      entryCount: 0,
    });

    const result = await service.startSession(hashedUid);

    expect(mockPrisma.anonymousUser.upsert).toHaveBeenCalledWith({
      where: { hashedUid },
      create: { hashedUid },
      update: {},
    });
    expect(mockPrisma.session.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: userId } }),
    );
    expect(result.sessionId).toBe(userId);
    expect(result.entryCount).toBe(0);
    expect(result.expiresAt).toBeTruthy();
  });
});
