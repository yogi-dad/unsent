import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async startSession(hashedUid: string): Promise<{
    sessionId: string;
    expiresAt: string;
    entryCount: number;
  }> {
    const user = await this.prisma.anonymousUser.upsert({
      where: { hashedUid },
      create: { hashedUid },
      update: {},
    });

    const ttlHours = this.config.get<number>('SESSION_TTL_HOURS') ?? 24;
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

    const session = await this.prisma.session.upsert({
      where: { id: user.id },
      create: { id: user.id, expiresAt },
      update: { expiresAt },
    });

    return {
      sessionId: session.id,
      expiresAt: session.expiresAt.toISOString(),
      entryCount: session.entryCount,
    };
  }
}
