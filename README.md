# FrameForge AI

**From screenplay to production-ready visual blueprint.**

FrameForge AI is an AI-powered film pre-production and visual continuity workspace built for independent filmmakers and AI directors. Starting from raw screenplay text, it extracts structured character and scene data, maintains canonical character visual reference profiles, plans scene-by-scene cinematic storyboards with editable image/video prompts, and audits externally generated frames for visual continuity discrepancies using multimodal Google Gemini models.

---

## Problem Statement

AI-assisted filmmaking and indie pre-production suffer from fragmented workflows and visual drift:
- Character appearance, wardrobe, hair, and accessories shift unpredictably across generated shots.
- Environment architecture, props, and lighting drift between scene setups.
- Teams copy-paste ad-hoc prompts with no separation between screenplay facts and AI creative choices.
- Visual continuity checks are manual, slow, and unstandardized.

## Solution

FrameForge AI connects four unified pre-production stages inside a single Next.js workspace:
1. **Screenplay Intelligence (`/`)**: Parses scripts into chronological scenes, preliminary shot breakdowns, locations, and script-grounded character attributes.
2. **Character Intelligence (`/characters`, `/characters/[id]`)**: Combines uploaded character reference sheets (via multimodal Gemini Vision) with screenplay metadata and user edits into confirmed canonical profiles with automatic script-vs-reference reconciliation.
3. **Cinematic Storyboard Engine (`/storyboard`)**: Generates shot sequences locked to confirmed character profiles, environment references, and project visual style, outputting start/end frames, camera blocking, continuity notes, and editable copy-ready image/video prompts with manual-edit overwrite protection.
4. **Continuity Guardian (`/continuity`)**: Compares externally generated cinematic frames against canonical character portraits, environment plates, and storyboard expectations, producing attribute-level statuses (`consistent`, `mismatch`, `not_assessable`), severity-ranked issues, preserved-attribute correction prompts, and persistent audit history.

---

## Key Features

- **Screenplay Blueprint Extraction**: Strict separation of explicitly scripted facts vs. minimal inferences (`"Not specified"` when omitted); built-in sample screenplay (`TITLE: PLATFORM FOUR`) and client + server Zod validation (`20`–`60,000` chars).
- **Studio Overview Hub (`/overview`)**: Visual readiness counters, completion percentages for every character, scene/shot metrics, and storage diagnostics.
- **Canonical Character Profiles**: Multimodal visual attribute extraction (`faceDescription`, `hairStyle`, `hairColor`, `clothing`, `accessories`, `distinctiveFeatures`), script-vs-reference reconciliation (`ReconciliationPanel`), manual overrides, and explicit `confirmed` lock status.
- **Environment & Visual Style Controls**: Project-wide realism/lighting/lens/contrast/grain settings plus per-location environment profiles with architectural traits and optional reference image uploads.
- **Continuity-Aware Storyboards**: Full-scene generation and single-shot regeneration aware of neighboring shots (`previousShot` / `nextShot`), persistent manual prompt edits (`userEdited: true`), and `409 CONFIRM_OVERWRITE` safeguards against accidental overwrites.
- **Multimodal Continuity Guardian**: Evaluates 6 structured categories (`character_appearance`, `clothing`, `accessories`, `environment`, `lighting`, `shot_continuity`), refuses to false-fail occluded/out-of-frame attributes (`not_assessable`), generates both targeted `Correction-Only Prompt` and `Complete Corrected Image Prompt`, and retains uploaded frame assets referenced by historical audits (`deleteImageIfUnreferenced`).

---

## Technical Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full pipeline details and a Mermaid system diagram.

### Technology Stack

| Layer | Technology | Version (`package.json`) |
|---|---|---|
| Framework | Next.js (App Router, Turbopack, Cache Components) | `16.5.1` |
| UI Library | React / React DOM | `19.3.1` |
| Language | TypeScript | `^5` |
| Styling | Tailwind CSS | `4.3.3` |
| Icons | Lucide React | `^1.88.0` |
| AI SDK | Google GenAI (`@google/genai`) | `^3.8.0` |
| Validation | Zod | `^4.6.7` |
| Linting | ESLint + `eslint-config-next` | `^10` / `16.5.1` |

### Application Routes & API Endpoints

- **UI Pages**: `/`, `/overview`, `/characters`, `/characters/[id]`, `/storyboard`, `/continuity`
- **API Routes**:
  - `POST /api/analyze` — Screenplay analysis and character/environment extraction
  - `GET / PUT /api/project` — Load/save full project state and storage metadata
  - `PATCH /api/project/style` — Update global visual style settings
  - `GET /api/characters`, `GET / PATCH /api/characters/[id]` — Manage character identities and confirmation state
  - `POST /api/characters/analyze-reference` — Multimodal character sheet analysis & reconciliation
  - `PATCH /api/environments/[id]` — Update environment metadata and reference links
  - `POST /api/storyboard/generate`, `POST /api/storyboard/regenerate-shot`, `GET / PATCH /api/storyboard/[sceneId]` — Storyboard generation, single-shot regeneration, and manual prompt editing
  - `POST /api/continuity/analyze`, `GET /api/continuity/reports` — Continuity Guardian audits and audit history
  - `POST /api/uploads`, `GET / DELETE /api/uploads/[id]` — Binary magic-byte validated image storage and serving

---

## Gemini AI Integration

All Gemini calls run strictly server-side in [`src/lib/gemini.ts`](src/lib/gemini.ts) via `@google/genai` (`GoogleGenAI`):
- Uses `responseMimeType: "application/json"` paired with explicit Gemini OpenAPI-style `Schema` (`responseSchema`) and post-parse Zod validation.
- Verifies model availability (`ensureModelAvailable`) and performs bounded transient retries (`1200ms`, `2400ms`) on `500`/`503` provider responses, automatically falling back to `GEMINI_FALLBACK_MODEL` on `MODEL_UNAVAILABLE` if configured.
- Keeps `GEMINI_API_KEY` out of client bundles, redacts key/token patterns in `extractProviderDetails`, and suppresses raw upstream `502` error details in production builds.

---

## Environment Configuration

Copy `.env.example` to `.env.local` in the project root:

```bash
cp .env.example .env.local
```

Configure the variables below in `.env.local` (never commit `.env.local`; it is ignored via `.gitignore`):

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Google Gemini API key used strictly in Next.js Route Handlers. |
| `GEMINI_MODEL` | Yes | Primary Gemini model ID supporting `generateContent` and multimodal input (e.g. `gemini-2.5-flash`). |
| `GEMINI_FALLBACK_MODEL` | No | Optional fallback model ID used when the primary model returns `503` unavailable. |

---

## Installation & Development Commands

Prerequisites: **Node.js >= 22** (tested locally on Node `v26.14.0` with `turbopackPluginRuntimeStrategy: "forceWorkerThreads"` for Windows local builds).

```bash
# 1. Install dependencies
npm install

# 2. Configure .env.local with GEMINI_API_KEY and GEMINI_MODEL

# 3. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Verification & Production Commands

```bash
# TypeScript static type check
npx tsc --noEmit

# ESLint check
npm run lint

# Optimized production build
npm run build

# Start production server
npm run start
```

---

## Testing Instructions

FrameForge AI currently does not bundle a Jest/Vitest/Playwright unit test script in `package.json`. End-to-end verification combines static checks (`npx tsc --noEmit`, `npm run lint`, `npm run build`) with manual/API acceptance verification:

1. **Screenplay Intelligence (`/`)**: Load the built-in sample script (`Load Sample`) or paste a multi-scene script and click **Analyze with AI**; verify title, logline, locations, characters, and initial scene shots appear and survive browser refresh.
2. **Character Intelligence (`/characters`)**: Open a character, upload a JPEG/PNG/WebP reference (`<= 8 MB`), run **Analyze Visual Reference**, inspect the script-vs-reference reconciliation table, and click **Confirm Profile**.
3. **Storyboard Engine (`/storyboard`)**: Select a scene, generate shots, edit a prompt, refresh Chrome to verify persistence, and attempt **Regenerate** to confirm the overwrite confirmation dialog triggers (`409 CONFIRM_OVERWRITE`).
4. **Continuity Guardian (`/continuity`)**: Upload generated frames against confirmed references, verify mismatch detection (e.g., shirt/watch/hairstyle) vs. occlusion handling (`not_assessable`), inspect `A. Correction-Only Prompt` preservation, click older Audit History items, and hard-reload Chrome to verify persistence.

---

## Known Limitations

- **Local File Persistence**: Active project state and uploaded images are stored locally under `.frameforge-data/` via `LocalFileStorageAdapter`. When `VERCEL` is set, storage falls back to ephemeral `/tmp/frameforge-data` (temporary serverless disk across cold starts).
- **Single Active Studio Project**: Currently operates on one active project slot (`default-studio-project`) without multi-user authentication or cloud database backing.
- **Legacy Orphaned Upload References**: Replacing/deleting older uploads prior to reference-protected cleanup leaves older historical audit entries pointing to removed IDs; the UI handles missing image files gracefully with `"Original ... file is unavailable"` placeholders.
- **No Built-in Image Generation**: FrameForge AI generates production image/video prompts and audits external frames rather than rendering video/image frames directly.

## Future Improvements

- Pluggable Supabase Postgres + Supabase Storage adapter implementing the existing `ProjectStorageAdapter` interface in `src/lib/storage/project-store.ts`.
- Multi-project workspace switcher and user authentication.
- Automated Playwright + Vitest CI test suite covering API contracts and UI persistence.
- Direct frame export and one-click inpainting handoff using generated correction-only prompts.
