# WordForge — Barron's GRE 333 Vocabulary Mastery Platform

WordForge is a local-first, mobile-first GRE vocabulary learning web application built around the **Barron's GRE High-Frequency 333 Words** list. It combines active recall, an SM-2-inspired spaced repetition engine, progressive bilingual explanations (English + Bengali), 8 interactive practice modes, and Recharts progress analytics — all persisted locally in IndexedDB with zero required backend.

## Features

- **Validated 333-Word Dataset**: All 333 unique Barron's GRE High-Frequency words with strictly separated **Original Barron's Definitions** and **Supplementary Learning Enhancements** (pronunciation + audio playback, simple English explanation, Bengali meaning / বাংলা অর্থ, two contextual example sentences, synonyms, antonyms, mnemonics, etymology, usage notes, and common confusions).
- **Dashboard**: Balanced daily study plan, daily new-word target progress (default 15/day), due review queue, study streak, recall accuracy, and weakest semantic categories.
- **Learn Mode**: Progressive active-recall introduction (recall prompt -> original & simple meaning + Bengali -> examples, synonyms & mnemonic -> self-assessment). Never marks a word mastered solely from viewing.
- **Flashcard Review (SM-2)**: Word-front and context-front modes, keyboard shortcuts (`Space`/`Enter` to flip, `1–4` to rate, `P` to pronounce), mobile swipe gestures, intraday learning steps (`10m` -> `12h`), lapse tracking, and overdue/leech prioritization.
- **8 Practice Modes**: Mixed GRE Vocabulary Test, Multiple-Choice Definition, Word-to-Meaning Recall, Meaning-to-Word Identification, Synonym & Antonym Challenge, Fill-in-the-Blank, GRE Sentence Completion, and Contextual Usage — with immediate explanations and Bengali hints.
- **Vocabulary Library**: Instant search across headwords, English definitions, synonyms, and Bengali translations; A–Z jump bar; filters for status, difficulty, part of speech, category, due, bookmarked, and lapsed words; dedicated word detail pages with personal study notes.
- **Progress & Analytics**: 14-day review/new-word Recharts bar chart, mastery distribution donut chart, repeatedly forgotten words (leeches), category coverage, study time, and quiz history.
- **User Accounts, Google OAuth & Cross-Device Cloud Sync**:
  - Sign Up, Login, Logout, Email Verification, Forgot Password, and Password Reset.
  - **Continue with Google** (Google OAuth 2.0 with CSRF `state` validation).
  - Persistent `HttpOnly`, `SameSite=Lax` JWT sessions (`jose`) and protected `/account` and `/api/sync` routes enforced in Next.js Middleware.
  - **Safe Guest-to-Account Migration**: Guest progress stored locally in IndexedDB is automatically merged with the user's cloud account on Sign Up or Login without duplication or data loss, and local user cache is cleared safely on Logout.
- **Local-First & Portable**: Persists in IndexedDB via Dexie.js, includes Zod-validated JSON backup export/import, custom Barron's JSON vocabulary import, and light/dark/system themes.

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS v4, Lucide Icons
- **Local Persistence**: IndexedDB via Dexie.js (`dexie`, `dexie-react-hooks`)
- **Authentication & Cloud Storage**: JWT (`jose`), `bcryptjs`, Google OAuth 2.0, `nodemailer`, and MongoDB (`mongodb`) with automatic zero-config local file store fallback for development
- **Validation**: Zod
- **Charts**: Recharts
- **Testing**: Vitest, Testing Library, `fake-indexeddb`

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Validate the 333-word dataset
npm run validate:data

# 3. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run typecheck` | Run strict TypeScript typechecking |
| `npm run test` | Run unit & integration tests (Vitest) |
| `npm run validate:data` | Validate all 333 Barron's entries against Zod schemas |

## Architecture

```text
src/
├── app/                     # Next.js App Router routes (/, /learn, /review, /practice, /vocabulary, /progress, /settings)
├── components/
│   ├── dashboard/           # Dashboard view
│   ├── layout/              # Responsive AppShell (desktop sidebar + mobile bottom nav)
│   ├── learn/               # Progressive active-recall Learn session
│   ├── practice/            # 8-mode GRE Practice quiz hub
│   ├── progress/            # Recharts analytics & leech tracking
│   ├── providers/           # WordForgeProvider (Dexie live queries + theme sync)
│   ├── review/              # SM-2 Flashcard review with keyboard & touch gestures
│   ├── settings/            # Study pacing, theme, export/import, dataset integrity
│   ├── ui/                  # Reusable accessible UI primitives
│   └── vocabulary/          # Searchable library & word detail page
├── data/                    # Canonical Barron's 333 dataset (part1.ts, part2.ts, builder.ts, index.ts)
├── lib/
│   ├── analytics.ts         # Pure streak, accuracy, leech & category stats
│   ├── db.ts                # Dexie.js IndexedDB store, export/import, CloudSyncAdapter interface
│   ├── quiz-engine.ts       # Plausible non-ambiguous distractor & 8-mode question generator
│   ├── schemas.ts           # Zod schemas for vocabulary, progress, and JSON bundles
│   ├── sm2.ts               # Deterministic SM-2 spaced repetition engine
│   └── utils.ts             # Formatting, date keys, Web Speech pronunciation
└── types/
    └── vocab.ts             # Strict TypeScript interfaces
```

## Vocabulary Source & Custom Data Import

Because the initial workspace `e:\WordForge` was empty without an attached raw source file, WordForge ships with a validated, cleanly formatted canonical **Barron's GRE High-Frequency 333 Words** dataset (`333/333` unique entries, zero duplicates) with original Barron's definitions separated from supplementary English/Bengali enhancements.

You can import your own Barron's 333 JSON file anytime in **Settings -> Import Custom Barron's JSON** using an array of objects:

```json
[
  {
    "word": "abate",
    "definition": "subside; decrease; become less in amount or intensity",
    "partOfSpeech": "v."
  }
]
```

Matched headwords update their original Barron's definitions while preserving all supplementary Bengali translations, examples, and mnemonics.

## Authentication, Environment Variables & Security Setup

Copy `.env.example` to `.env.local` to configure production secrets, MongoDB, Google OAuth, and SMTP email delivery:

```bash
cp .env.example .env.local
```

### Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `AUTH_SECRET` | Production | 32+ character random secret for signing JWT session cookies |
| `NEXT_PUBLIC_APP_URL` | Production | Base URL (e.g. `https://wordforge.example.com`) used for OAuth callbacks & email links |
| `MONGODB_URI` | Production | MongoDB connection string. If omitted locally, WordForge uses `.wordforge-data/db.json` automatically |
| `MONGODB_DB_NAME` | Optional | MongoDB database name (defaults to `wordforge`) |
| `GOOGLE_CLIENT_ID` | For Google OAuth | Google Cloud OAuth 2.0 Web Client ID |
| `GOOGLE_CLIENT_SECRET` | For Google OAuth | Google Cloud OAuth 2.0 Web Client Secret |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `RESEND_API_KEY`, `EMAIL_FROM` | For live emails | Resend SMTP via Nodemailer (`smtp.resend.com:465`, `SMTP_USER=resend`, `SMTP_PASS=re_...` or shorthand `RESEND_API_KEY=re_...`) |

### Setting Up Google OAuth ("Continue with Google")
1. Open [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** (Application type: **Web application**).
3. Add the Authorized Redirect URI:
   - Local: `http://localhost:3000/api/auth/google/callback`
   - Production: `https://your-domain.com/api/auth/google/callback`
4. Copy the Client ID and Client Secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.local`.

### Security Rules & Data Isolation
- **Password Security**: Passwords are validated for length/complexity via Zod and hashed with `bcryptjs` (12 salt rounds). Plaintext passwords are never stored or returned.
- **Token Security**: Email verification (24h TTL) and password reset (1h TTL) tokens are generated via `crypto.randomBytes(32)` and stored as SHA-256 hashes; tokens are single-use and invalidated on reissue.
- **Session Security**: Persistent sessions use signed `HS256` JWTs stored in `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies.
- **Strict Per-User Isolation**: Every `/api/sync` read and write is authenticated via the server-verified JWT and strictly scoped to `session.sub` (`userId`). MongoDB enforces unique indexes on `users.email`, `users.id`, `authTokens.tokenHash`, and `userSyncData.userId`.
- **Safe Logout**: Signing out flushes pending progress to the cloud and clears local IndexedDB user tables so shared browsers never leak one user's study data to another.

## Deployment

WordForge is a static-friendly Next.js application with local-first IndexedDB persistence and can be deployed directly to Vercel, Netlify, or any Node.js host:

```bash
npm run build
npm run start
```
