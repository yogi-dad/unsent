import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ReleaseLetterDto } from './dto/release-letter.dto';

@Injectable()
export class LetterService {
  constructor(private readonly prisma: PrismaService) {}

  async logEntry(
    hashedUid: string,
    dto: ReleaseLetterDto,
  ): Promise<{ id: string; createdAt: string }> {
    const user = await this.prisma.anonymousUser.upsert({
      where: { hashedUid },
      create: { hashedUid },
      update: {},
    });

    const entry = await this.prisma.entry.create({
      data: {
        userId: user.id,
        wordCount: dto.wordCount,
        charCount: dto.charCount,
        keywordFlags: dto.keywordFlags,
        sentimentScore: dto.sentimentScore,
      },
    });

    await this.prisma.session.updateMany({
      where: { id: user.id },
      data: { entryCount: { increment: 1 } },
    });

    return { id: entry.id, createdAt: entry.createdAt.toISOString() };
  }
}
