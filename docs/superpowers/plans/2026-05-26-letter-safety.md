# Letter + Safety Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the full-screen Unsent Letter composer with client-side safety scan, acknowledgment/safety cards, silent Firebase anonymous auth, and server-side Entry metadata logging — letter text never leaves the browser.

**Architecture:** Safety scan + sentiment scoring run entirely client-side using `@unsent/shared` keyword lists and the `sentiment` npm package. On Release, text is wiped from DOM immediately, then only `{ wordCount, charCount, keywordFlags, sentimentScore }` is POSTed fire-and-forget to the API. Two backend endpoints: `POST /session/start` (auth bootstrap) and `POST /letter/release` (metadata log). No content ever stored or transmitted.

**Tech Stack:** React 18, Framer Motion 11, Zustand 4, Vitest, @testing-library/react, sentiment (AFINN-165), NestJS 10, Prisma 5, Firebase Admin SDK 12, Node crypto (built-in)

---

## File Map

### Backend — new/modified
- Modify: `packages/shared/src/types/index.ts` — add `keywordFlags` to `SafetyScanResult`
- Modify: `apps/api/prisma/schema.prisma` — add `hashedUid String @unique` to `AnonymousUser`
- Modify: `apps/api/src/modules/auth/auth.guard.ts` — implement Firebase token verify + SHA-256 UID hash
- Modify: `apps/api/src/modules/session/session.module.ts` — import `AuthModule`
- Modify: `apps/api/src/modules/session/session.service.ts` — implement `startSession()`
- Modify: `apps/api/src/modules/session/session.controller.ts` — implement `POST /session/start`
- Modify: `apps/api/src/modules/letter/letter.module.ts` — import `AuthModule`
- Create: `apps/api/src/modules/letter/dto/release-letter.dto.ts` — validated DTO
- Modify: `apps/api/src/modules/letter/letter.service.ts` — implement `logEntry()`
- Modify: `apps/api/src/modules/letter/letter.controller.ts` — implement `POST /letter/release`

### Backend — tests
- Create: `apps/api/src/modules/auth/auth.guard.spec.ts`
- Create: `apps/api/src/modules/session/session.service.spec.ts`
- Create: `apps/api/src/modules/letter/letter.service.spec.ts`

### Frontend — new/modified
- Modify: `apps/web/vite.config.ts` — add Vitest test config
- Create: `apps/web/src/test/setup.ts` — jest-dom matchers
- Create: `apps/web/src/lib/safety.ts` — `scanForDistress()` pure function
- Create: `apps/web/src/lib/sentiment.ts` — `computeSentiment()` pure function
- Create: `apps/web/src/hooks/useSessionBootstrap.ts`
- Create: `apps/web/src/hooks/useLetterRelease.ts`
- Create: `apps/web/src/components/letter/ComposerTextarea.tsx`
- Create: `apps/web/src/components/letter/ReleaseButton.tsx`
- Create: `apps/web/src/components/letter/AcknowledgmentCard.tsx`
- Create: `apps/web/src/components/safety/SafetyCard.tsx`
- Create: `apps/web/src/components/letter/LetterComposer.tsx`
- Modify: `apps/web/src/pages/Home.tsx` — render `LetterComposer`

### Frontend — tests
- Create: `apps/web/src/lib/safety.test.ts`
- Create: `apps/web/src/lib/sentiment.test.ts`
- Create: `apps/web/src/hooks/useLetterRelease.test.ts`

---

### Task 1: Update shared types + Prisma schema + migration

**Files:**
- Modify: `packages/shared/src/types/index.ts`
- Modify: `apps/api/prisma/schema.prisma`

**Prerequisites:** Docker Desktop must be running. Run `docker-compose up -d` from the repo root if containers are not already up.

- [ ] **Step 1: Add `keywordFlags` to `SafetyScanResult` in shared types**

Replace the `SafetyScanResult` interface in `packages/shared/src/types/index.ts`:

```typescript
export interface Echo {
  id: string;
  content: string;
  createdAt: string;
}

export interface Entry {
  id: string;
  wordCount: number;
  charCount: number;
  keywordFlags: string[];
  sentimentScore: number | null;
  createdAt: string;
}

export interface Session {
  sessionId: string;
  expiresAt: string;
  entryCount: number;
}

export type PatternType =
  | 'keyword_frequency'
  | 'entry_length_drift'
  | 'entry_frequency'
  | 'sentiment_arc';

export interface Pattern {
  type: PatternType;
  observation: string;
  weight: number;
}

export interface SafetyResource {
  name: string;
  contact: string;
  message: string;
}

export interface SafetyScanResult {
  flagged: boolean;
  score: number;
  keywordFlags: string[];
  resource: SafetyResource | null;
}
```

- [ ] **Step 2: Rebuild shared package**

```bash
pnpm --filter @unsent/shared build
```

Expected: `CJS Build success` and `ESM Build success` lines, no errors.

- [ ] **Step 3: Add `hashedUid` to `AnonymousUser` in Prisma schema**

Replace the full content of `apps/api/prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model AnonymousUser {
  id        String   @id @default(uuid())
  hashedUid String   @unique
  createdAt DateTime @default(now())
  entries   Entry[]

  @@map("anonymous_users")
}

model Entry {
  id             String        @id @default(uuid())
  userId         String
  user           AnonymousUser @relation(fields: [userId], references: [id], onDelete: Cascade)
  wordCount      Int
  charCount      Int
  keywordFlags   String[]
  sentimentScore Float?
  createdAt      DateTime      @default(now())

  @@index([userId, createdAt])
  @@map("entries")
}

model Echo {
  id        String   @id @default(uuid())
  content   String   @db.VarChar(140)
  createdAt DateTime @default(now())

  @@map("echoes")
}

model Session {
  id         String   @id
  createdAt  DateTime @default(now())
  expiresAt  DateTime
  entryCount Int      @default(0)

  @@map("sessions")
}
```

- [ ] **Step 4: Run Prisma migration**

```bash
pnpm --filter @unsent/api exec prisma migrate dev --name add-hashed-uid
```

Expected output includes: `The following migration(s) have been applied: 20260526_add_hashed_uid` and `Your database is now in sync with your schema.`

- [ ] **Step 5: Regenerate Prisma client**

```bash
pnpm --filter @unsent/api exec prisma generate
```

Expected: `Generated Prisma Client`.

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/types/index.ts apps/api/prisma/schema.prisma apps/api/prisma/migrations
git commit -m "feat: add keywordFlags to SafetyScanResult + hashedUid to AnonymousUser"
```

---

### Task 2: FirebaseAuthGuard implementation

**Files:**
- Modify: `apps/api/src/modules/auth/auth.guard.ts`
- Create: `apps/api/src/modules/auth/auth.guard.spec.ts`

**Context:** The guard class is already named `FirebaseAuthGuard` in the scaffold. Keep that name. `ConfigService` is globally available (ConfigModule is `isGlobal: true` in app.module.ts). The guard verifies the Firebase ID token and attaches `hashedUid` (SHA-256 of `uid + UID_PEPPER`) to the request object.

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/modules/auth/auth.guard.spec.ts`:

```typescript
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
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm --filter @unsent/api test -- --testPathPattern=auth.guard.spec
```

Expected: FAIL — `FirebaseAuthGuard` is currently a placeholder that returns `true` without doing any of this.

- [ ] **Step 3: Implement FirebaseAuthGuard**

Replace `apps/api/src/modules/auth/auth.guard.ts`:

```typescript
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';
import * as crypto from 'crypto';

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: this.config.get<string>('FIREBASE_PROJECT_ID'),
          clientEmail: this.config.get<string>('FIREBASE_CLIENT_EMAIL'),
          privateKey: this.config
            .get<string>('FIREBASE_PRIVATE_KEY')
            ?.replace(/\\n/g, '\n'),
        }),
      });
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    const token = this.extractToken(req);
    if (!token) throw new UnauthorizedException();

    const decoded = await admin.auth().verifyIdToken(token).catch(() => {
      throw new UnauthorizedException();
    });

    const pepper = this.config.get<string>('UID_PEPPER') ?? '';
    (req as Record<string, unknown>).hashedUid = crypto
      .createHash('sha256')
      .update(decoded.uid + pepper)
      .digest('hex');

    return true;
  }

  private extractToken(req: Record<string, unknown>): string | null {
    const headers = req.headers as Record<string, string> | undefined;
    const auth = headers?.['authorization'] ?? '';
    if (!auth.startsWith('Bearer ')) return null;
    return auth.slice(7);
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
pnpm --filter @unsent/api test -- --testPathPattern=auth.guard.spec
```

Expected: PASS — 3 tests passing.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/modules/auth/auth.guard.ts apps/api/src/modules/auth/auth.guard.spec.ts
git commit -m "feat: implement FirebaseAuthGuard with token verification and UID hashing"
```

---

### Task 3: SessionService + SessionController

**Files:**
- Modify: `apps/api/src/modules/session/session.service.ts`
- Modify: `apps/api/src/modules/session/session.controller.ts`
- Modify: `apps/api/src/modules/session/session.module.ts`
- Create: `apps/api/src/modules/session/session.service.spec.ts`

**Context:** `POST /session/start` is protected by `FirebaseAuthGuard`. The guard attaches `hashedUid` to the request. `SessionService.startSession()` upserts the `AnonymousUser` by `hashedUid`, then upserts a `Session` using the user's UUID as the session ID. `Session.id` has no default in the schema — we supply the user's UUID. `ConfigService` is globally available.

- [ ] **Step 1: Write the failing test**

Create `apps/api/src/modules/session/session.service.spec.ts`:

```typescript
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
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm --filter @unsent/api test -- --testPathPattern=session.service.spec
```

Expected: FAIL — `startSession` is not implemented.

- [ ] **Step 3: Implement SessionService**

Replace `apps/api/src/modules/session/session.service.ts`:

```typescript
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
```

- [ ] **Step 4: Run test to verify it passes**

```bash
pnpm --filter @unsent/api test -- --testPathPattern=session.service.spec
```

Expected: PASS — 1 test passing.

- [ ] **Step 5: Implement SessionController**

Replace `apps/api/src/modules/session/session.controller.ts`:

```typescript
import { Controller, Post, Req, UseGuards } from '@nestjs/common';
import { SessionService } from './session.service';
import { FirebaseAuthGuard } from '../auth/auth.guard';

@Controller('session')
export class SessionController {
  constructor(private readonly sessionService: SessionService) {}

  @Post('start')
  @UseGuards(FirebaseAuthGuard)
  start(@Req() req: { hashedUid: string }) {
    return this.sessionService.startSession(req.hashedUid);
  }
}
```

- [ ] **Step 6: Update SessionModule to import AuthModule**

Replace `apps/api/src/modules/session/session.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { SessionController } from './session.controller';
import { SessionService } from './session.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [SessionController],
  providers: [SessionService],
  exports: [SessionService],
})
export class SessionModule {}
```

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/modules/session/
git commit -m "feat: implement SessionService and POST /session/start"
```

---

### Task 4: LetterService + LetterController + ReleaseLetterDto

**Files:**
- Create: `apps/api/src/modules/letter/dto/release-letter.dto.ts`
- Modify: `apps/api/src/modules/letter/letter.service.ts`
- Modify: `apps/api/src/modules/letter/letter.controller.ts`
- Modify: `apps/api/src/modules/letter/letter.module.ts`
- Create: `apps/api/src/modules/letter/letter.service.spec.ts`

**Context:** `POST /letter/release` accepts only metadata — no letter text ever. `LetterService.logEntry()` upserts `AnonymousUser` by `hashedUid`, creates an `Entry`, then increments `Session.entryCount` using `updateMany` (no-op if session missing). Returns `{ id, createdAt }`.

- [ ] **Step 1: Create ReleaseLetterDto**

Create `apps/api/src/modules/letter/dto/release-letter.dto.ts`:

```typescript
import {
  IsArray,
  IsInt,
  IsNumber,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';

export class ReleaseLetterDto {
  @IsInt()
  @Min(0)
  wordCount: number;

  @IsInt()
  @Min(0)
  charCount: number;

  @IsArray()
  @IsString({ each: true })
  keywordFlags: string[];

  @ValidateIf((o: ReleaseLetterDto) => o.sentimentScore !== null)
  @IsNumber()
  sentimentScore: number | null;
}
```

- [ ] **Step 2: Write the failing test**

Create `apps/api/src/modules/letter/letter.service.spec.ts`:

```typescript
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
```

- [ ] **Step 3: Run test to verify it fails**

```bash
pnpm --filter @unsent/api test -- --testPathPattern=letter.service.spec
```

Expected: FAIL — `logEntry` is not implemented.

- [ ] **Step 4: Implement LetterService**

Replace `apps/api/src/modules/letter/letter.service.ts`:

```typescript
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
```

- [ ] **Step 5: Run test to verify it passes**

```bash
pnpm --filter @unsent/api test -- --testPathPattern=letter.service.spec
```

Expected: PASS — 1 test passing.

- [ ] **Step 6: Implement LetterController**

Replace `apps/api/src/modules/letter/letter.controller.ts`:

```typescript
import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { LetterService } from './letter.service';
import { ReleaseLetterDto } from './dto/release-letter.dto';
import { FirebaseAuthGuard } from '../auth/auth.guard';

@Controller('letter')
export class LetterController {
  constructor(private readonly letterService: LetterService) {}

  @Post('release')
  @UseGuards(FirebaseAuthGuard)
  release(
    @Req() req: { hashedUid: string },
    @Body() dto: ReleaseLetterDto,
  ) {
    return this.letterService.logEntry(req.hashedUid, dto);
  }
}
```

- [ ] **Step 7: Update LetterModule to import AuthModule**

Replace `apps/api/src/modules/letter/letter.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { LetterController } from './letter.controller';
import { LetterService } from './letter.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [LetterController],
  providers: [LetterService],
})
export class LetterModule {}
```

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/modules/letter/
git commit -m "feat: implement LetterService and POST /letter/release"
```

---

### Task 5: Frontend Vitest setup + safety utilities

**Files:**
- Modify: `apps/web/vite.config.ts`
- Create: `apps/web/src/test/setup.ts`
- Create: `apps/web/src/lib/safety.ts`
- Create: `apps/web/src/lib/sentiment.ts`
- Create: `apps/web/src/lib/safety.test.ts`
- Create: `apps/web/src/lib/sentiment.test.ts`

**Context:** Install Vitest, jsdom, @testing-library/react, @testing-library/jest-dom, and `sentiment` into apps/web. `scanForDistress` is a pure function that runs client-side. `computeSentiment` uses the `sentiment` npm package (AFINN-165) and returns `null` for texts under 3 words. Both consume types from `@unsent/shared`.

- [ ] **Step 1: Install dependencies**

```bash
pnpm --filter @unsent/web add sentiment
pnpm --filter @unsent/web add -D vitest @vitest/coverage-v8 @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```

Expected: packages installed, no peer dep errors.

- [ ] **Step 2: Add Vitest config to vite.config.ts**

Replace `apps/web/vite.config.ts`:

```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
  },
  optimizeDeps: {
    include: ['sentiment'],
  },
});
```

- [ ] **Step 3: Create test setup file**

Create `apps/web/src/test/setup.ts`:

```typescript
import '@testing-library/jest-dom';
```

- [ ] **Step 4: Write failing tests for scanForDistress**

Create `apps/web/src/lib/safety.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { scanForDistress } from './safety';

describe('scanForDistress', () => {
  it('returns flagged=false and score=0 for neutral content', () => {
    const result = scanForDistress('I had a good day today');
    expect(result.flagged).toBe(false);
    expect(result.score).toBe(0);
    expect(result.keywordFlags).toEqual([]);
    expect(result.resource).toBeNull();
  });

  it('flags HIGH keyword with score >= 3', () => {
    const result = scanForDistress('I want to die and I cannot go on');
    expect(result.flagged).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(3);
    expect(result.keywordFlags.length).toBeGreaterThan(0);
    expect(result.resource).not.toBeNull();
  });

  it('flags MEDIUM keyword — worthless alone scores 2 which is below threshold', () => {
    const result = scanForDistress('I feel worthless today');
    expect(result.score).toBe(2);
    expect(result.flagged).toBe(false);
  });

  it('flags combined LOW keywords that push score to threshold', () => {
    const result = scanForDistress("I'm not okay and I'm falling apart and I can't cope");
    expect(result.score).toBeGreaterThanOrEqual(3);
    expect(result.flagged).toBe(true);
  });

  it('is case-insensitive', () => {
    const result = scanForDistress('SUICIDE is on my mind');
    expect(result.flagged).toBe(true);
  });

  it('returns iCall resource when flagged', () => {
    const result = scanForDistress('I want to die');
    expect(result.resource?.name).toBe('iCall');
    expect(result.resource?.contact).toBe('9152987821');
  });
});
```

- [ ] **Step 5: Run test to verify it fails**

```bash
pnpm --filter @unsent/web test -- safety.test.ts
```

Expected: FAIL — `./safety` module not found.

- [ ] **Step 6: Implement scanForDistress**

Create `apps/web/src/lib/safety.ts`:

```typescript
import { DISTRESS_KEYWORDS, SAFETY_RESOURCE } from '@unsent/shared';
import type { SafetyScanResult } from '@unsent/shared';

export function scanForDistress(content: string): SafetyScanResult {
  const lower = content.toLowerCase();
  let score = 0;
  const keywordFlags: string[] = [];

  for (const kw of DISTRESS_KEYWORDS.HIGH) {
    if (lower.includes(kw)) {
      score += 3;
      keywordFlags.push(kw);
    }
  }
  for (const kw of DISTRESS_KEYWORDS.MEDIUM) {
    if (lower.includes(kw)) {
      score += 2;
      keywordFlags.push(kw);
    }
  }
  for (const kw of DISTRESS_KEYWORDS.LOW) {
    if (lower.includes(kw)) {
      score += 1;
      keywordFlags.push(kw);
    }
  }

  return {
    flagged: score >= 3,
    score,
    keywordFlags,
    resource: score >= 3 ? { ...SAFETY_RESOURCE } : null,
  };
}
```

- [ ] **Step 7: Run safety tests to verify they pass**

```bash
pnpm --filter @unsent/web test -- safety.test.ts
```

Expected: PASS — 6 tests passing.

- [ ] **Step 8: Write failing tests for computeSentiment**

Create `apps/web/src/lib/sentiment.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { computeSentiment } from './sentiment';

describe('computeSentiment', () => {
  it('returns null for text under 3 words', () => {
    expect(computeSentiment('hello')).toBeNull();
    expect(computeSentiment('hello world')).toBeNull();
    expect(computeSentiment('')).toBeNull();
  });

  it('returns a number for text with 3 or more words', () => {
    const score = computeSentiment('I feel good today');
    expect(typeof score).toBe('number');
  });

  it('returns positive score for clearly positive content', () => {
    const score = computeSentiment('I love this wonderful beautiful day');
    expect(score).toBeGreaterThan(0);
  });

  it('returns negative score for clearly negative content', () => {
    const score = computeSentiment('I hate this terrible awful day');
    expect(score).toBeLessThan(0);
  });
});
```

- [ ] **Step 9: Run test to verify it fails**

```bash
pnpm --filter @unsent/web test -- sentiment.test.ts
```

Expected: FAIL — `./sentiment` module not found.

- [ ] **Step 10: Implement computeSentiment**

Create `apps/web/src/lib/sentiment.ts`:

```typescript
import Sentiment from 'sentiment';

const analyzer = new Sentiment();

export function computeSentiment(content: string): number | null {
  const words = content.trim().split(/\s+/).filter(Boolean);
  if (words.length < 3) return null;
  const result = analyzer.analyze(content);
  return result.comparative;
}
```

- [ ] **Step 11: Run sentiment tests to verify they pass**

```bash
pnpm --filter @unsent/web test -- sentiment.test.ts
```

Expected: PASS — 4 tests passing.

- [ ] **Step 12: Run all web tests**

```bash
pnpm --filter @unsent/web test
```

Expected: PASS — 10 tests total, 0 failures.

- [ ] **Step 13: Commit**

```bash
git add apps/web/vite.config.ts apps/web/src/test/ apps/web/src/lib/safety.ts apps/web/src/lib/safety.test.ts apps/web/src/lib/sentiment.ts apps/web/src/lib/sentiment.test.ts
git commit -m "feat: add Vitest setup, scanForDistress, and computeSentiment utilities"
```

---

### Task 6: useSessionBootstrap hook

**Files:**
- Create: `apps/web/src/hooks/useSessionBootstrap.ts`

**Context:** Called once on `LetterComposer` mount. Fires `signInAnonymously`, gets the ID token, POSTs to `/session/start`, and stores the session ID in Zustand. Failures are swallowed silently — the user can still write without a session (metadata POST will simply fail silently too). The hook has no return value.

- [ ] **Step 1: Implement useSessionBootstrap**

Create `apps/web/src/hooks/useSessionBootstrap.ts`:

```typescript
import { useEffect } from 'react';
import { signInAnonymously } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { api } from '../lib/api';
import { useSessionStore } from '../store/session.store';

export function useSessionBootstrap(): void {
  const setSession = useSessionStore((s) => s.setSession);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap(): Promise<void> {
      const credential = await signInAnonymously(auth);
      const token = await credential.user.getIdToken();
      const res = await api.post<{ sessionId: string; expiresAt: string; entryCount: number }>(
        '/session/start',
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!cancelled) setSession(res.data.sessionId);
    }

    bootstrap().catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [setSession]);
}
```

- [ ] **Step 2: Verify TypeScript compilation**

```bash
pnpm --filter @unsent/web exec tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/hooks/useSessionBootstrap.ts
git commit -m "feat: add useSessionBootstrap hook"
```

---

### Task 7: useLetterRelease hook

**Files:**
- Create: `apps/web/src/hooks/useLetterRelease.ts`
- Create: `apps/web/src/hooks/useLetterRelease.test.ts`

**Context:** Encapsulates the full release sequence. The `release(content, onWipe)` function: scans for distress → computes sentiment → derives word/char counts → calls `onWipe()` to clear the textarea immediately → fires the metadata POST → updates `releaseState`. The POST is fire-and-forget (never awaited before showing the card). `auth.currentUser` may be null if Firebase hasn't resolved yet; in that case skip the POST silently.

- [ ] **Step 1: Write the failing test**

Create `apps/web/src/hooks/useLetterRelease.test.ts`:

```typescript
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../lib/safety', () => ({
  scanForDistress: vi.fn(),
}));
vi.mock('../lib/sentiment', () => ({
  computeSentiment: vi.fn().mockReturnValue(-0.5),
}));
vi.mock('../lib/api', () => ({
  api: { post: vi.fn().mockResolvedValue({}) },
}));
vi.mock('../lib/firebase', () => ({
  auth: { currentUser: null },
}));

import { useLetterRelease } from './useLetterRelease';
import { scanForDistress } from '../lib/safety';

const mockScan = vi.mocked(scanForDistress);

describe('useLetterRelease', () => {
  beforeEach(() => vi.clearAllMocks());

  it('starts in idle state', () => {
    const { result } = renderHook(() => useLetterRelease());
    expect(result.current.releaseState).toBe('idle');
    expect(result.current.isReleasing).toBe(false);
  });

  it('transitions to acknowledged when scan score < 3', async () => {
    mockScan.mockReturnValue({ flagged: false, score: 0, keywordFlags: [], resource: null });
    const onWipe = vi.fn();
    const { result } = renderHook(() => useLetterRelease());

    await act(async () => {
      result.current.release('I had a nice day', onWipe);
    });

    expect(onWipe).toHaveBeenCalled();
    expect(result.current.releaseState).toBe('acknowledged');
  });

  it('transitions to safety when scan score >= 3', async () => {
    mockScan.mockReturnValue({
      flagged: true,
      score: 3,
      keywordFlags: ['want to die'],
      resource: { name: 'iCall', contact: '9152987821', message: 'A human is available.' },
    });
    const onWipe = vi.fn();
    const { result } = renderHook(() => useLetterRelease());

    await act(async () => {
      result.current.release('I want to die', onWipe);
    });

    expect(result.current.releaseState).toBe('safety');
  });

  it('reset() returns state to idle', async () => {
    mockScan.mockReturnValue({ flagged: false, score: 0, keywordFlags: [], resource: null });
    const { result } = renderHook(() => useLetterRelease());

    await act(async () => {
      result.current.release('hello world today', vi.fn());
    });
    act(() => result.current.reset());

    expect(result.current.releaseState).toBe('idle');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm --filter @unsent/web test -- useLetterRelease.test.ts
```

Expected: FAIL — `./useLetterRelease` module not found.

- [ ] **Step 3: Implement useLetterRelease**

Create `apps/web/src/hooks/useLetterRelease.ts`:

```typescript
import { useState, useCallback } from 'react';
import { scanForDistress } from '../lib/safety';
import { computeSentiment } from '../lib/sentiment';
import { api } from '../lib/api';
import { auth } from '../lib/firebase';

export type ReleaseState = 'idle' | 'releasing' | 'acknowledged' | 'safety';

export interface UseLetterReleaseResult {
  release: (content: string, onWipe: () => void) => void;
  isReleasing: boolean;
  releaseState: ReleaseState;
  reset: () => void;
}

export function useLetterRelease(): UseLetterReleaseResult {
  const [releaseState, setReleaseState] = useState<ReleaseState>('idle');

  const release = useCallback((content: string, onWipe: () => void): void => {
    setReleaseState('releasing');

    const scanResult = scanForDistress(content);
    const sentimentScore = computeSentiment(content);
    const words = content.trim().split(/\s+/).filter(Boolean);
    const wordCount = words.length;
    const charCount = content.length;

    onWipe();

    const user = auth.currentUser;
    if (user) {
      user
        .getIdToken()
        .then((token) => {
          return api.post(
            '/letter/release',
            {
              wordCount,
              charCount,
              keywordFlags: scanResult.keywordFlags,
              sentimentScore,
            },
            { headers: { Authorization: `Bearer ${token}` } },
          );
        })
        .catch(() => {});
    }

    setReleaseState(scanResult.flagged ? 'safety' : 'acknowledged');
  }, []);

  const reset = useCallback(() => setReleaseState('idle'), []);

  return {
    release,
    isReleasing: releaseState === 'releasing',
    releaseState,
    reset,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
pnpm --filter @unsent/web test -- useLetterRelease.test.ts
```

Expected: PASS — 4 tests passing.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/hooks/useLetterRelease.ts apps/web/src/hooks/useLetterRelease.test.ts
git commit -m "feat: add useLetterRelease hook with safety scan and fire-and-forget POST"
```

---

### Task 8: ComposerTextarea + ReleaseButton components

**Files:**
- Create: `apps/web/src/components/letter/ComposerTextarea.tsx`
- Create: `apps/web/src/components/letter/ReleaseButton.tsx`

**Context:** `ComposerTextarea` is a controlled textarea in Lora serif font. Placeholder fades via CSS on the element — use a class that applies `opacity-0` to the placeholder when the field has content (`:placeholder-shown` trick via Tailwind `placeholder-opacity` or a custom CSS class). No spell-check, no autocorrect. `ReleaseButton` shows an amber button that is disabled when content is empty or `isReleasing` is true; shows a spinner when `isReleasing`.

- [ ] **Step 1: Implement ComposerTextarea**

Create `apps/web/src/components/letter/ComposerTextarea.tsx`:

```tsx
import { LETTER_MAX_LENGTH } from '../../constants';

interface ComposerTextareaProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function ComposerTextarea({ value, onChange, disabled }: ComposerTextareaProps) {
  return (
    <textarea
      className={[
        'w-full flex-1 resize-none bg-transparent',
        'font-serif text-ivory text-lg leading-loose',
        'placeholder:text-mist placeholder:italic',
        'focus:outline-none',
        'transition-opacity duration-300',
        disabled ? 'opacity-50 cursor-not-allowed' : '',
      ].join(' ')}
      placeholder="Start writing. No one will ever read this."
      value={value}
      onChange={(e) => onChange(e.target.value)}
      maxLength={LETTER_MAX_LENGTH}
      spellCheck={false}
      autoCorrect="off"
      autoCapitalize="off"
      disabled={disabled}
      aria-label="Letter composer"
    />
  );
}
```

- [ ] **Step 2: Implement ReleaseButton**

Create `apps/web/src/components/letter/ReleaseButton.tsx`:

```tsx
interface ReleaseButtonProps {
  onClick: () => void;
  disabled: boolean;
  isReleasing: boolean;
}

export function ReleaseButton({ onClick, disabled, isReleasing }: ReleaseButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || isReleasing}
      className={[
        'px-6 py-2 rounded text-sm font-sans font-medium tracking-wide',
        'transition-opacity duration-200',
        disabled || isReleasing
          ? 'bg-amber-muted text-graphite opacity-40 cursor-not-allowed'
          : 'bg-amber-muted text-graphite opacity-100 hover:opacity-90',
      ].join(' ')}
      aria-label="Release letter"
    >
      {isReleasing ? (
        <span className="inline-flex items-center gap-2">
          <svg
            className="animate-spin h-3 w-3"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v8H4z"
            />
          </svg>
          Releasing
        </span>
      ) : (
        'Release'
      )}
    </button>
  );
}
```

- [ ] **Step 3: Verify TypeScript compilation**

```bash
pnpm --filter @unsent/web exec tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/letter/ComposerTextarea.tsx apps/web/src/components/letter/ReleaseButton.tsx
git commit -m "feat: add ComposerTextarea and ReleaseButton components"
```

---

### Task 9: AcknowledgmentCard + SafetyCard components

**Files:**
- Create: `apps/web/src/components/letter/AcknowledgmentCard.tsx`
- Create: `apps/web/src/components/safety/SafetyCard.tsx`

**Context:** Both are full-screen overlays using Framer Motion `AnimatePresence` + `motion.div` with `opacity` variants. `AcknowledgmentCard` auto-dismisses after 6 seconds (falls back to "write another"). `SafetyCard` has NO auto-dismiss — the user must actively close. They are never shown simultaneously — the parent (`LetterComposer`) renders one or the other based on `releaseState`.

- [ ] **Step 1: Implement AcknowledgmentCard**

Create `apps/web/src/components/letter/AcknowledgmentCard.tsx`:

```tsx
import { useEffect } from 'react';
import { motion } from 'framer-motion';

interface AcknowledgmentCardProps {
  onWriteAnother: () => void;
  onDone: () => void;
}

const overlay = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.4 } },
  exit: { opacity: 0, transition: { duration: 0.4 } },
};

export function AcknowledgmentCard({ onWriteAnother, onDone }: AcknowledgmentCardProps) {
  useEffect(() => {
    const timer = setTimeout(onWriteAnother, 6000);
    return () => clearTimeout(timer);
  }, [onWriteAnother]);

  return (
    <motion.div
      key="acknowledgment"
      variants={overlay}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="fixed inset-0 bg-graphite flex flex-col items-center justify-center gap-8 z-50"
      aria-live="polite"
    >
      <p className="font-serif italic text-mist text-xl text-center px-8">
        You wrote it. That&apos;s enough.
      </p>
      <div className="flex gap-6">
        <button
          onClick={onWriteAnother}
          className="text-mist font-sans text-sm tracking-wide hover:text-ivory transition-colors duration-200"
        >
          write another
        </button>
        <span className="text-slate" aria-hidden="true">·</span>
        <button
          onClick={onDone}
          className="text-mist font-sans text-sm tracking-wide hover:text-ivory transition-colors duration-200"
        >
          I&apos;m done
        </button>
      </div>
    </motion.div>
  );
}
```

- [ ] **Step 2: Implement SafetyCard**

Create `apps/web/src/components/safety/SafetyCard.tsx`:

```tsx
import { motion } from 'framer-motion';
import { SAFETY_RESOURCE } from '@unsent/shared';

interface SafetyCardProps {
  onClose: () => void;
}

const overlay = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.4 } },
  exit: { opacity: 0, transition: { duration: 0.4 } },
};

export function SafetyCard({ onClose }: SafetyCardProps) {
  return (
    <motion.div
      key="safety"
      variants={overlay}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="fixed inset-0 bg-graphite flex flex-col items-center justify-center gap-6 z-50"
      aria-live="assertive"
      role="alertdialog"
      aria-label="Safety resources"
    >
      <p className="text-amber-muted font-sans text-3xl font-light tracking-widest">
        {SAFETY_RESOURCE.name}
      </p>
      <a
        href={`tel:${SAFETY_RESOURCE.contact}`}
        className="text-amber-muted font-sans text-2xl tracking-widest hover:opacity-80 transition-opacity"
        aria-label={`Call ${SAFETY_RESOURCE.name} at ${SAFETY_RESOURCE.contact}`}
      >
        {SAFETY_RESOURCE.contact}
      </a>
      <p className="text-mist font-sans text-sm text-center px-8 max-w-sm leading-relaxed">
        {SAFETY_RESOURCE.message}
      </p>
      <button
        onClick={onClose}
        className="mt-4 text-slate font-sans text-sm tracking-wide hover:text-mist transition-colors duration-200"
      >
        close
      </button>
    </motion.div>
  );
}
```

- [ ] **Step 3: Verify TypeScript compilation**

```bash
pnpm --filter @unsent/web exec tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/letter/AcknowledgmentCard.tsx apps/web/src/components/safety/SafetyCard.tsx
git commit -m "feat: add AcknowledgmentCard and SafetyCard overlay components"
```

---

### Task 10: LetterComposer root + wire into Home page

**Files:**
- Create: `apps/web/src/components/letter/LetterComposer.tsx`
- Modify: `apps/web/src/pages/Home.tsx`

**Context:** `LetterComposer` is the root component that owns everything: session bootstrap, local textarea state, release orchestration, and conditional card rendering. `AnimatePresence` wraps the card area so Framer Motion can animate them in/out. The Home page replaces its placeholder with `<LetterComposer />`. Textarea content lives in local state only — never in Zustand, never persisted beyond this component's lifetime.

- [ ] **Step 1: Implement LetterComposer**

Create `apps/web/src/components/letter/LetterComposer.tsx`:

```tsx
import { useState, useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useSessionBootstrap } from '../../hooks/useSessionBootstrap';
import { useLetterRelease } from '../../hooks/useLetterRelease';
import { ComposerTextarea } from './ComposerTextarea';
import { ReleaseButton } from './ReleaseButton';
import { AcknowledgmentCard } from './AcknowledgmentCard';
import { SafetyCard } from '../safety/SafetyCard';
import { LETTER_MAX_LENGTH } from '../../constants';

export function LetterComposer() {
  const [content, setContent] = useState('');
  const { release, isReleasing, releaseState, reset } = useLetterRelease();

  useSessionBootstrap();

  const handleRelease = useCallback(() => {
    release(content, () => setContent(''));
  }, [content, release]);

  const handleWriteAnother = useCallback(() => {
    reset();
    setContent('');
  }, [reset]);

  const handleDone = useCallback(() => {
    reset();
    setContent('');
  }, [reset]);

  const charCount = content.length;
  const showCharCount = charCount > 0;

  return (
    <main className="relative min-h-screen bg-graphite flex flex-col px-8 py-12 md:px-16 md:py-16">
      <div className="flex-1 flex flex-col max-w-2xl w-full mx-auto gap-6">
        <ComposerTextarea
          value={content}
          onChange={setContent}
          disabled={isReleasing}
        />

        <div className="flex items-center justify-between">
          <span
            className={[
              'font-sans text-xs text-mist transition-opacity duration-300',
              showCharCount ? 'opacity-100' : 'opacity-0',
            ].join(' ')}
            aria-label={`${charCount} of ${LETTER_MAX_LENGTH} characters`}
          >
            {charCount} / {LETTER_MAX_LENGTH}
          </span>

          <ReleaseButton
            onClick={handleRelease}
            disabled={content.trim().length === 0}
            isReleasing={isReleasing}
          />
        </div>
      </div>

      <AnimatePresence>
        {releaseState === 'acknowledged' && (
          <AcknowledgmentCard
            onWriteAnother={handleWriteAnother}
            onDone={handleDone}
          />
        )}
        {releaseState === 'safety' && (
          <SafetyCard onClose={handleWriteAnother} />
        )}
      </AnimatePresence>
    </main>
  );
}
```

- [ ] **Step 2: Update Home page to render LetterComposer**

Replace `apps/web/src/pages/Home.tsx`:

```tsx
import { LetterComposer } from '../components/letter/LetterComposer';

export function Home() {
  return <LetterComposer />;
}
```

- [ ] **Step 3: Verify TypeScript compilation**

```bash
pnpm --filter @unsent/web exec tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Run all web tests**

```bash
pnpm --filter @unsent/web test
```

Expected: all tests passing, 0 failures.

- [ ] **Step 5: Start the dev server and verify the UI renders**

Ensure Docker is running and the API is up (`pnpm dev`). Open `http://localhost:5173`. Verify:
- Full-screen dark background (`#1C1C1E`)
- Textarea with placeholder "Start writing. No one will ever read this." in italic serif font
- Placeholder is visible when empty
- Release button visible, disabled (amber, low opacity) when textarea is empty
- Typing content: placeholder fades, Release button becomes active, char count appears
- Clicking Release with neutral content: textarea clears immediately, AcknowledgmentCard fades in with "You wrote it. That's enough."
- AcknowledgmentCard auto-dismisses after 6 seconds or on button click

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/letter/LetterComposer.tsx apps/web/src/pages/Home.tsx
git commit -m "feat: wire LetterComposer into Home — full letter + safety flow complete"
```
