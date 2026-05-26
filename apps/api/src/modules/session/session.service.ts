import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { PendoTrackingService } from '../../common/pendo-tracking.service';

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly pendo: PendoTrackingService,
  ) {}

  async startSession(hashedUid: string): Promise<{
    sessionId: string;
    expiresAt: string;
    entryCount: number;
  }> {
    // Check if user exists before upsert to detect new user creation
    const existingUser = await this.prisma.anonymousUser.findUnique({
      where: { hashedUid },
    });

    const user = await this.prisma.anonymousUser.upsert({
      where: { hashedUid },
      create: { hashedUid },
      update: {},
    });

    // Pendo: track anonymous_user_created only on first creation
    if (!existingUser) {
      this.pendo.track('anonymous_user_created', hashedUid, {
        hashedUid,
        creationSource: 'session_start',
      });
    }

    const ttlHours = this.config.get<number>('SESSION_TTL_HOURS') ?? 24;
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

    // Check if session already exists to detect returning sessions
    const existingSession = await this.prisma.session.findUnique({
      where: { id: user.id },
    });

    const session = await this.prisma.session.upsert({
      where: { id: user.id },
      create: { id: user.id, expiresAt },
      update: { expiresAt },
    });

    // Pendo: track session_started
    this.pendo.track('session_started', hashedUid, {
      sessionId: session.id,
      expiresAt: session.expiresAt.toISOString(),
      entryCount: session.entryCount,
      sessionTtlHours: ttlHours,
      isReturningSession: !!existingSession,
    });

    return {
      sessionId: session.id,
      expiresAt: session.expiresAt.toISOString(),
      entryCount: session.entryCount,
    };
  }
}
