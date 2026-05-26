import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PendoTrackingService } from '../../common/pendo-tracking.service';
import { ReleaseLetterDto } from './dto/release-letter.dto';
import { DISTRESS_KEYWORDS } from '@unsent/shared';

@Injectable()
export class LetterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pendo: PendoTrackingService,
  ) {}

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

    const updatedSession = await this.prisma.session.updateMany({
      where: { id: user.id },
      data: { entryCount: { increment: 1 } },
    });

    // Pendo: track letter_released
    const highSeverityCount = dto.keywordFlags.filter((k) =>
      DISTRESS_KEYWORDS.HIGH.some((h) => k.toLowerCase().includes(h)),
    ).length;

    this.pendo.track('letter_released', hashedUid, {
      wordCount: dto.wordCount,
      charCount: dto.charCount,
      keywordFlags: dto.keywordFlags.join(','),
      sentimentScore: dto.sentimentScore,
      keywordCount: dto.keywordFlags.length,
      highSeverityKeywordCount: highSeverityCount,
      entryId: entry.id,
    });

    // Pendo: track distress_keywords_detected (only when keywords present)
    if (dto.keywordFlags.length > 0) {
      const mediumSeverityCount = dto.keywordFlags.filter((k) =>
        DISTRESS_KEYWORDS.MEDIUM.some((m) => k.toLowerCase().includes(m)),
      ).length;
      const lowSeverityCount = dto.keywordFlags.filter((k) =>
        DISTRESS_KEYWORDS.LOW.some((l) => k.toLowerCase().includes(l)),
      ).length;

      this.pendo.track('distress_keywords_detected', hashedUid, {
        keywordCount: dto.keywordFlags.length,
        highSeverityCount,
        mediumSeverityCount,
        lowSeverityCount,
        sentimentScore: dto.sentimentScore,
        resourceShown: highSeverityCount > 0 || mediumSeverityCount > 0,
      });
    }

    // Pendo: track writing_session_entry_added
    if (updatedSession.count > 0) {
      this.pendo.track('writing_session_entry_added', hashedUid, {
        sessionId: user.id,
        entryId: entry.id,
      });
    }

    return { id: entry.id, createdAt: entry.createdAt.toISOString() };
  }
}
