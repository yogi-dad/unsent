# Letter + Safety Layer Design — Unsent
**Date:** 2026-05-26
**Scope:** Unsent Letter composer, Release flow, Safety scan, Acknowledgment/Safety cards, Session bootstrap, Entry logging
**Status:** Approved

---

## 1. Overview

The Letter surface is the emotional core of Unsent — a full-screen private writing space. Letters are never sent, never stored, and never leave the browser as text. On Release, a client-side safety scan runs, the text is wiped from memory, and only anonymous metadata is POSTed to the API.

**Core philosophy:** expression over solution, observation over advice. No word count pressure, no recipient field, no judgment triggers.

---

## 2. User Flow

1. **Page load** — Firebase anonymous auth fires silently in the background. The composer is immediately visible — no loading gate.
2. **Writing** — Full-screen Lora serif textarea. Placeholder fades on first keystroke. Char count shown subtly. Release button disabled while empty.
3. **Release tapped** — Client-side sequence (all synchronous before network):
   - Safety scan runs against `DISTRESS_KEYWORDS` from `@unsent/shared`
   - AFINN sentiment score computed client-side
   - Word count + char count derived from text
   - Textarea value is cleared from DOM and local state (text gone from memory)
   - Metadata POSTed to API (fire-and-forget — card shown immediately, not awaited)
4. **Card shown:**
   - `score >= 3` → **SafetyCard** (iCall name + number, one human sentence, "close" button only)
   - `score < 3` → **AcknowledgmentCard** ("You wrote it. That's enough.", "write another" or "I'm done")
   - Never both cards simultaneously
5. **Card dismissed** — auto-dismisses after 6 seconds or on button tap. Composer resets to blank.

---

## 3. Safety Scoring

Uses `DISTRESS_KEYWORDS` from `packages/shared`:

| Tier | Points | Examples |
|------|--------|---------|
| HIGH | 3 | "kill myself", "want to die", "suicide" |
| MEDIUM | 2 | "hurt myself", "worthless", "hopeless" |
| LOW | 1 | "not okay", "can't cope" |

Score = sum of all matched keyword points. Threshold: `score >= 3` (matches `SAFETY_SCORE_THRESHOLD` env var on the API, but scan is client-side).

Matching: case-insensitive substring match on the full letter text.

Resource shown: `SAFETY_RESOURCE` from `@unsent/shared` — iCall, 9152987821.

---

## 4. Frontend Components

All letter components live in `src/components/letter/`. Safety components in `src/components/safety/`.

### `LetterComposer` (`src/components/letter/LetterComposer.tsx`)
Root component. Responsibilities:
- Calls `useSessionBootstrap()` on mount (triggers Firebase auth + session start)
- Holds textarea content in **local React state only** — never in Zustand, never persisted
- Renders `ComposerTextarea`, `ReleaseButton`, char count
- Calls `release()` from `useLetterRelease` on button tap
- Renders `AcknowledgmentCard` or `SafetyCard` based on `releaseState`

### `ComposerTextarea` (`src/components/letter/ComposerTextarea.tsx`)
- `<textarea>` element, Lora serif font, no resize handle
- Auto-expands to fill viewport height (`min-height: 100%`)
- Placeholder text: `"Start writing. No one will ever read this."`
- Placeholder fades via CSS `:placeholder-shown` selector as soon as user types
- `spellCheck={false}`, `autoCorrect="off"`, `autoCapitalize="off"`
- `maxLength` = `LETTER_MAX_LENGTH` (10,000 from env)

### `ReleaseButton` (`src/components/letter/ReleaseButton.tsx`)
- Amber button, bottom-right of composer
- Disabled when content is empty or `isReleasing === true`
- Shows spinner (300ms) while `isReleasing`

### `AcknowledgmentCard` (`src/components/letter/AcknowledgmentCard.tsx`)
- Full-screen graphite overlay, centered content
- Message: `"You wrote it. That's enough."` — Lora italic, mist gray
- Two ghost buttons: "write another" (resets composer) | "I'm done" (navigates away or clears state)
- Auto-dismisses after 6 seconds if untouched (falls back to "write another" behaviour)
- Entrance: fade-in 400ms. Exit: fade-out 400ms.

### `SafetyCard` (`src/components/safety/SafetyCard.tsx`)
- Full-screen graphite overlay, centered content
- Resource name in amber: "iCall"
- Contact number in amber, large: "9152987821"
- One sentence below: `SAFETY_RESOURCE.message` ("If you need to talk to someone right now, a real human is available.")
- Single button: "close" — resets composer, no auto-dismiss (user must actively close)
- Never shown alongside AcknowledgmentCard

### `useLetterRelease` hook (`src/hooks/useLetterRelease.ts`)
Encapsulates the release sequence. Interface:

```ts
type ReleaseState = 'idle' | 'releasing' | 'acknowledged' | 'safety';

function useLetterRelease(): {
  release: (content: string) => void;
  isReleasing: boolean;
  releaseState: ReleaseState;
  reset: () => void;
}
```

Sequence inside `release(content)`:
1. Set state → `'releasing'`
2. Run `scanForDistress(content)` → `SafetyScanResult`
3. Compute `sentimentScore` via AFINN
4. Derive `wordCount`, `charCount`
5. Call `onWipe()` callback (clears textarea in parent)
6. Fire-and-forget POST to `/api/v1/letter/release`
7. Set state → `score >= 3 ? 'safety' : 'acknowledged'`

### `useSessionBootstrap` hook (`src/hooks/useSessionBootstrap.ts`)
Called once by `LetterComposer` on mount:
1. `signInAnonymously(auth)` from Firebase SDK
2. Get ID token: `user.getIdToken()`
3. POST `/api/v1/session/start` with `Authorization: Bearer <token>`
4. Store `{ sessionId, expiresAt, entryCount }` in `useSessionStore`

### `scanForDistress` utility (`src/lib/safety.ts`)
Pure function. Takes `content: string`, returns `SafetyScanResult`:
```ts
function scanForDistress(content: string): SafetyScanResult
```
- Lowercases content
- Iterates HIGH (3pts), MEDIUM (2pts), LOW (1pts) keyword arrays
- Accumulates score + matched keyword flags
- Returns `{ flagged: score >= 3, score, resource: score >= 3 ? SAFETY_RESOURCE : null }`

### `computeSentiment` utility (`src/lib/sentiment.ts`)
Pure function using the `sentiment` npm package (AFINN-165, `apps/web` dependency).
```ts
function computeSentiment(content: string): number | null
```
Returns the `comparative` score from the `sentiment` package (score normalised by word count). Returns `null` if fewer than 3 words (too short to be meaningful).

---

## 5. Backend

### `POST /api/v1/session/start`
**Guard:** `AuthGuard`
**Body:** none (UID from token)
**Logic:** `SessionService.startSession(hashedUid)` — upserts a `Session` row. If one exists and is not expired, refreshes `expiresAt`. Returns `{ sessionId, expiresAt, entryCount }`.

### `POST /api/v1/letter/release`
**Guard:** `AuthGuard`
**Body DTO:**
```ts
class ReleaseLetterDto {
  wordCount: number;      // @IsInt() @Min(0)
  charCount: number;      // @IsInt() @Min(0)
  keywordFlags: string[]; // @IsArray() @IsString({ each: true })
  sentimentScore: number | null; // @IsNumber() or @IsNull()
}
```
**Logic:** `LetterService.logEntry(hashedUid, dto)`:
1. Find or create `AnonymousUser` by `hashedUid`
2. Create `Entry` row with the DTO fields
3. Increment `Session.entryCount` for the active session
4. Return `{ id, createdAt }`

Letter text is **never** a parameter at any point in this path.

### `AuthGuard` (`src/modules/auth/auth.guard.ts`)
Already scaffolded. Verifies Firebase ID token, hashes UID with SHA-256 + `UID_PEPPER`, attaches `hashedUid` to `request`.

---

## 6. Data Models

One schema change required: `AnonymousUser` needs a `hashedUid` field so users can be looked up by their hashed Firebase UID.

```prisma
model AnonymousUser {
  id        String   @id @default(uuid())
  hashedUid String   @unique
  createdAt DateTime @default(now())
  entries   Entry[]

  @@map("anonymous_users")
}
```

`LetterService.logEntry()` does `prisma.anonymousUser.upsert({ where: { hashedUid }, create: { hashedUid }, update: {} })` to find-or-create the user row.

`Entry` and `Session` models are unchanged. A new migration is required for the `hashedUid` column.

---

## 7. Styling Notes

- **Font:** Lora (`font-serif` in Tailwind) for the textarea only. All UI chrome uses Inter (`font-sans`).
- **Background:** `bg-graphite` (`#1C1C1E`) full-screen.
- **Text color:** `text-ivory` (`#F2F2F7`) for letter content, `text-mist` (`#8E8E93`) for placeholder and supporting UI.
- **Release button:** `bg-amber-muted` (`#D4A853`), `text-graphite`.
- **Char count:** `text-mist`, bottom-left, disappears when at 0.
- **Motion:** Framer Motion fade only — no spring, no bounce. 400ms–600ms transitions. `AcknowledgmentCard` and `SafetyCard` use `AnimatePresence` + `opacity` variants.

---

## 8. Out of Scope

- Letter editing / drafts (ephemeral by design — one session, one write)
- Multiple simultaneous letters
- Copy/paste detection or restrictions
- Letter history or retrieval
- Offline support
- Push notifications
- Pattern Mirror integration (separate feature spec)
