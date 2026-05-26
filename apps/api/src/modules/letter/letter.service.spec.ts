import { Test } from '@nestjs/testing';
import { LetterService } from './letter.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ReleaseLetterDto } from './dto/release-letter.dto';

const mockPrisma = {
  anonymousUser: { upsert: jest.fn() },
  entry: { create: jest.fn() },
  session: { updateMany: jest.fn() },
};

describe('LetterService', () => {
  let service: LetterService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        LetterService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(LetterService);
    jest.clearAllMocks();
  });

  it('creates entry and increments session count', async () => {
    const userId = 'user-uuid-999';
    const entryId = 'entry-uuid-001';
    const createdAt = new Date();
    const hashedUid = 'hashed-xyz';
    const dto: ReleaseLetterDto = {
      wordCount: 42,
      charCount: 210,
      keywordFlags: [],
      sentimentScore: -0.3,
    };

    mockPrisma.anonymousUser.upsert.mockResolvedValue({ id: userId });
    mockPrisma.entry.create.mockResolvedValue({ id: entryId, createdAt });
    mockPrisma.session.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.logEntry(hashedUid, dto);

    expect(mockPrisma.anonymousUser.upsert).toHaveBeenCalledWith({
      where: { hashedUid },
      create: { hashedUid },
      update: {},
    });
    expect(mockPrisma.entry.create).toHaveBeenCalledWith({
      data: {
        userId,
        wordCount: 42,
        charCount: 210,
        keywordFlags: [],
        sentimentScore: -0.3,
      },
    });
    expect(mockPrisma.session.updateMany).toHaveBeenCalledWith({
      where: { id: userId },
      data: { entryCount: { increment: 1 } },
    });
    expect(result.id).toBe(entryId);
    expect(result.createdAt).toBe(createdAt.toISOString());
  });
});
