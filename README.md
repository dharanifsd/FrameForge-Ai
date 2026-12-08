# FrameForge AI

**From screenplay to production-ready visual blueprint.**

An AI-powered film pre-production and visual continuity workspace built with Next.js App Router, Google Gemini (`@google/genai`), and Supabase (`@supabase/supabase-js`) for persistent production blueprints, canonical cast identities, continuity-locked storyboards, and multimodal frame audits.

---

## Live Demo

- **Live Application:** [https://frame-forge-ai-delta.vercel.app/](https://frame-forge-ai-delta.vercel.app/)
- **GitHub Repository:** [https://github.com/dharanifsd/FrameForge-Ai](https://github.com/dharanifsd/FrameForge-Ai)

> **Current Production Persistence Note:** A live check of `https://frame-forge-ai-delta.vercel.app/overview` (`GET /api/project`) currently returns `storage.provider: "tmp-ephemeral"` (`persistentAcrossRestarts: false`), indicating the Vercel environment is awaiting `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (plus a redeploy) to activate cloud PostgreSQL & Storage persistence. Local end-to-end verification against a live Supabase project (`storage.provider: "supabase"`) has already passed (see [Testing and Verification](#testing-and-verification)).

---

## About FrameForge AI

Independent filmmakers and AI directors often juggle disconnected scripts, image generators, and manual notes—leading to character appearance drift, inconsistent wardrobe props, and conflicting scene lighting across shots. FrameForge AI consolidates script analysis, canonical character identity locking, shot-by-shot prompt engineering, and visual quality control into one unified workspace backed by a pluggable persistence layer supporting Supabase PostgreSQL and private Supabase Storage.

## Problem Statement

- **Visual Drift Across Shots:** Generative image/video models frequently alter hairstyles, shirt colors, sleeve styling, and props (such as wristwatches) from frame to frame.
- **Scene & Lighting Inconsistency:** Architectural styling, time-of-day mood, and color palettes shift unintentionally between cuts.
- **Unstructured Prompt Workflows:** Directors lack a grounded source of truth separating explicit screenplay facts from AI cinematographic choices.
- **Fragile Audit Trails:** Ad-hoc visual checks rarely preserve original reference plates, generated frames, and targeted fix instructions across sessions.

## Solution

FrameForge AI connects four sequential production modules inside one Next.js App Router workspace:

1. **Screenplay Intelligence (`/`):** Parses screenplay text into chronological scenes, locations, preliminary shot breakdowns, and strictly script-grounded character attributes.
2. **Character Intelligence (`/characters`, `/characters/[id]`):** Pairs uploaded character reference sheets (via multimodal Gemini Vision) with screenplay data and automatic script-vs-reference reconciliation so directors can confirm canonical visual profiles.
3. **Cinematic Storyboard Engine (`/storyboard`):** Synthesizes scene-by-scene shot plans anchored to confirmed character profiles, environment plates, and project visual style, outputting coherent start/end frame descriptions and copyable prompts with edit-overwrite protection.
4. **Continuity Guardian (`/continuity`):** Audits generated cinematic frames against canonical portraits, environment references, and storyboard expectations—returning attribute-level statuses, occlusion-safe `Not Assessable` ratings, surgical correction-only prompts, and durable audit history.

---

## Core Features

- **Screenplay Blueprint Extraction:** Strict grounding (`"Not specified"` for omitted details) with a built-in sample screenplay (`TITLE: PLATFORM FOUR`) and Zod input validation (`20`–`60,000` characters).
- **Studio Overview Hub (`/overview`):** Displays live character readiness percentages, pipeline counts, scene/shot totals, and active persistence diagnostics (`supabase`, `local-filesystem`, or `tmp-ephemeral`).
- **Canonical Character Lock:** Extracts observable facial features, hair, eyes, skin lighting/tone, clothing, accessories, and silhouette via Gemini Vision, reconciles script vs. visual traits (`ReconciliationPanel`), supports manual edits, and tracks `pending` -> `analyzed` -> `confirmed` states.
- **Visual Style & Environment Controls:** Project-wide realism, aspect ratio, color palette, lighting style, and camera look settings alongside per-location environment profiles and uploaded architectural reference plates.
- **Continuity-Aware Storyboard Editor:** Full-scene generation and neighbor-aware single-shot regeneration (`previousShot` / `nextShot`), persistent manual prompt editing (`userEdited: true`), and `409 CONFIRM_OVERWRITE` safeguards.
- **Multimodal Continuity Guardian:** Evaluates `character_appearance`, `clothing`, `accessories`, `environment`, `lighting`, and `shot_continuity`; avoids false failures on cropped/occluded attributes (`not_assessable`); produces targeted `Correction-Only Prompt` + `Complete Corrected Image Prompt` outputs; and protects assets referenced by historical audits (`trg_prevent_referenced_image_delete` and `deleteImageIfUnreferenced`).

---

## Application Workflow

1. **Analyze Script (`/`)**: Paste a screenplay (or click **Load Sample**) and run **Analyze with AI** (`POST /api/analyze`) to populate scenes, characters, and environments.
2. **Confirm Cast (`/characters/[id]`)**: Upload a JPEG/PNG/WebP reference image (`<= 8 MB`), run **Analyze Visual Reference** (`POST /api/characters/analyze-reference`), review the reconciliation table, adjust attributes if needed, and **Confirm Profile** (`PATCH /api/characters/[id]`).
3. **Direct Storyboard (`/storyboard`)**: Configure project visual style (`PATCH /api/project/style`) and environment references (`PATCH /api/environments/[id]`), generate shots (`POST /api/storyboard/generate`), refine individual prompts (`PATCH /api/storyboard/[sceneId]`), or regenerate specific shots (`POST /api/storyboard/regenerate-shot`).
4. **Audit Generated Frames (`/continuity`)**: Select Scene, Shot, and Character, upload a generated frame (`POST /api/uploads`), run **Analyze Continuity** (`POST /api/continuity/analyze`), review discrepancies and the targeted correction prompt, and revisit past snapshots in **Audit History** (`GET /api/continuity/reports`).

---

## Application Preview

No static screenshot image files are currently committed in `public/` or `docs/`. Before final hackathon judging, capture and commit screenshots under `docs/screenshots/` (and embed them here) showing:

1. **Screenplay Intelligence (`/`):** Input script alongside extracted scenes, characters, and preliminary shots.
2. **Character Intelligence (`/characters/[id]`):** Uploaded canonical portrait with Gemini Vision extraction, script-vs-reference reconciliation table, and `Confirmed` status badge.
3. **Cinematic Storyboard Engine (`/storyboard`):** Generated scene shots displaying Start/End frame continuity, editable image/video prompts, and style/environment settings.
4. **Continuity Guardian (`/continuity`):** Side-by-side canonical vs. generated frame comparison, attribute-level discrepancy breakdown, `Correction-Only Prompt`, and Audit History rail.
5. **Studio Overview (`/overview`):** Active project metrics and **Persistence Status** confirming `"supabase"` in production.

---

## Technology Stack

| Layer | Technology | Version (`package.json`) | Purpose in Codebase |
|---|---|---|---|
| Framework | Next.js (App Router, Turbopack, Cache Components) | `16.5.1` | Full-stack UI routing & server Route Handlers |
| UI Library | React / React DOM | `19.3.1` | Client workspaces & `ProjectProvider` context |
| Language | TypeScript | `^5` | End-to-end static typing (`src/types/film.ts`) |
| Styling & Icons | Tailwind CSS, Lucide React | `4.3.3`, `^1.88.0` | Dark studio UI styling & iconography |
| AI Integration | Google GenAI SDK (`@google/genai`) | `^3.8.0` | Structured JSON outputs & multimodal vision analysis (`src/lib/gemini.ts`) |
| Cloud Database | Supabase PostgreSQL (`@supabase/supabase-js`) | `^2.120.0` | Relational persistence for projects, cast, storyboards, audits, and asset metadata |
| Cloud Object Storage | Supabase Storage (`@supabase/supabase-js`) | `^2.120.0` | Private bucket storage (`frameforge-assets`) for uploaded images |
| Validation | Zod | `^4.6.7` | Request/response runtime schemas (`src/lib/schemas.ts`) |
| Tooling | ESLint + `eslint-config-next` | `^10` / `16.5.1` | Static linting |

---

## System Architecture

Additional project documentation:
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Pipeline architecture and Mermaid system diagram
- [docs/SUPABASE_MIGRATION.md](docs/SUPABASE_MIGRATION.md) — Relational schema, bucket configuration, and deployment guide
- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) — 3–5 minute live hackathon walkthrough script
- [docs/DEVPOST_SUBMISSION.md](docs/DEVPOST_SUBMISSION.md) — Draft Devpost submission narrative

### Data & Storage Flow

- **Server-Only Persistence Boundary:** Client components never connect to Supabase directly. Browser requests communicate solely with Next.js Route Handlers (`src/app/api/**`), hydrated via `GET /api/project` inside [`ProjectProvider`](src/components/providers/ProjectProvider.tsx) (which also maintains a `localStorage` fallback mirror under `frameforge_project_state_v2`).
- **Storage Adapter Pattern (`src/lib/storage/`):**
  - [`shared.ts`](src/lib/storage/shared.ts): Defines `ProjectStorageAdapter`, `StoredImageRecord`, binary upload validation (`validateImageUpload`: 8 MB max, MIME + JPEG/PNG/WebP header signature check), and path-safe ID validation (`sanitizeImageId`).
  - [`supabase-store.ts`](src/lib/storage/supabase-store.ts): Implements `SupabaseStorageAdapter` using server-only `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Reads/rehydrates relational tables in parallel and writes multi-table project snapshots atomically via the PostgreSQL `save_frameforge_project(p_project JSONB)` RPC.
  - [`project-store.ts`](src/lib/storage/project-store.ts): Retains `LocalFileStorageAdapter` (`.frameforge-data/project.json` + `.frameforge-data/uploads/`, or `os.tmpdir()/frameforge-data` on `VERCEL` if unconfigured) and exports `projectStorage` via `getActiveStorageAdapter()`, automatically selecting `SupabaseStorageAdapter` when `FRAMEFORGE_STORAGE_PROVIDER=supabase` or when `auto` detects both Supabase env vars.
- **PostgreSQL Tables (`supabase/migrations/001_initial_schema.sql`):**
  - `projects`, `characters`, `environments`, `storyboard_scenes`, `storyboard_shots`, `continuity_reports`, and `image_assets`.
  - Historical `continuity_reports` rows are upserted (`ON CONFLICT (id) DO NOTHING`) without overwriting older audit records, and `trg_prevent_referenced_image_delete` blocks deleting any `image_assets` row referenced by audits or active character/environment profiles.
- **Image Assets & Stable URLs:**
  - Uploaded images are saved to the **private** Supabase Storage bucket (`frameforge-assets` under `projects/default-studio-project/<uuid>.<ext>`) alongside an `image_assets` metadata row.
  - All database records store stable relative URLs (`/api/uploads/<uuid>`), streamed dynamically by `GET /api/uploads/[id]` ([route handler](src/app/api/uploads/%5Bid%5D/route.ts)) using server credentials so private bucket objects stay inaccessible to anonymous public requests.

---

## Environment Configuration

Copy `.env.example` to `.env.local` for local development (`.env.local` is ignored by Git via `.gitignore`):

```bash
cp .env.example .env.local
```

All application secrets and Supabase settings are strictly **server-side** environment variables—there are **no** `NEXT_PUBLIC_*` Supabase or Gemini variables because neither Gemini nor Supabase is initialized in client/browser code.

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Google Gemini API key read exclusively on the server (`src/lib/gemini.ts`). Obtain from Google AI Studio. |
| `GEMINI_MODEL` | Yes | Primary Gemini model identifier supporting `generateContent` and multimodal input (e.g., `gemini-2.5-flash`). Obtain/verify in Google AI Studio. |
| `GEMINI_FALLBACK_MODEL` | No | Optional backup Gemini model ID automatically retried when the primary model returns `503 MODEL_UNAVAILABLE`. |
| `SUPABASE_URL` | For Supabase | Project API URL (`https://<project-ref>.supabase.co`). Found in **Supabase Dashboard -> Project Settings -> Data API / API Settings**. |
| `SUPABASE_SERVICE_ROLE_KEY` | For Supabase | Server-only secret key used by Route Handlers & migration scripts (bypasses RLS securely on the backend; **never** expose in browser or `NEXT_PUBLIC_`). Found in **Supabase Dashboard -> Project Settings -> API Keys**. |
| `SUPABASE_STORAGE_BUCKET` | No | Private Supabase Storage bucket name for uploaded assets (defaults to `frameforge-assets`). |
| `FRAMEFORGE_STORAGE_PROVIDER` | No | Adapter selector: `auto` (default — uses Supabase when `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` are set, else local storage), `supabase`, or `local`. |

*(Platform variables read automatically at runtime: `VERCEL` in `next.config.ts` / `project-store.ts`, and `NODE_ENV` in `src/lib/gemini.ts`.)*

---

## Local Installation

**Prerequisites:** Node.js `>= 22` (tested locally on Node `v26.14.0`). On local Windows builds where `VERCEL` is unset, `next.config.ts` enables `experimental.turbopackPluginRuntimeStrategy: "forceWorkerThreads"`.

1. **Clone the repository:**
   ```bash
   git clone https://github.com/dharanifsd/FrameForge-Ai.git
   cd FrameForge-Ai
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Configure `.env.local`:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `GEMINI_API_KEY`, `GEMINI_MODEL`, and (if using Supabase locally) your Supabase variables from the table above.
4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Supabase Setup

1. **Create a Supabase Project:** Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. **Run Database Schema Migration:** Open **SQL Editor** in your Supabase project, paste and execute [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) to create all 7 tables, indexes, RLS policies, `trg_prevent_referenced_image_delete`, and `save_frameforge_project(JSONB)`.
3. **Configure Private Storage Bucket & Policies:** Execute [`supabase/migrations/002_storage_bucket.sql`](supabase/migrations/002_storage_bucket.sql) in the SQL Editor to create the private `frameforge-assets` bucket (`public = false`, `8 MB` limit, `image/jpeg` / `image/png` / `image/webp`) with public/anon object access denied.
4. **Configure Credentials in `.env.local`:** Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=frameforge-assets`, and `FRAMEFORGE_STORAGE_PROVIDER=auto` (or `supabase`).
5. **Optional — Migrate Existing `.frameforge-data/` Records:**
   ```bash
   # Read-only inspection (no remote writes)
   npm run migrate:supabase

   # Upload valid assets and import project data (safely aborts if project already exists in Supabase)
   npm run migrate:supabase -- --apply
   ```

---

## Vercel Deployment

When Supabase PostgreSQL and private Supabase Storage are configured on Vercel, project records, storyboard shots, uploaded reference plates, and historical continuity audits persist across serverless deployments and cold starts.

1. **Connect Repository:** Import `dharanifsd/FrameForge-Ai` in the [Vercel Dashboard](https://vercel.com/new) (Framework Preset: **Next.js**).
2. **Set Environment Variables in Vercel (`Project Settings -> Environment Variables`):**
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL`
   - `GEMINI_FALLBACK_MODEL` *(optional)*
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET` (`frameforge-assets`)
   - `FRAMEFORGE_STORAGE_PROVIDER` (`supabase`)
3. **Deploy & Activate Configuration:** Push commits or trigger a **Redeploy** in Vercel after saving environment variables so serverless functions pick up the Supabase credentials.
4. **Production Behavior & Verification Checklist:**
   - Do **not** set `FRAMEFORGE_STORAGE_PROVIDER=local` on Vercel; if `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is missing and `auto` is active, Vercel falls back to ephemeral `/tmp/frameforge-data`.
   - `next.config.ts` automatically skips local Windows `turbopackPluginRuntimeStrategy` experimental flags when `VERCEL` is present.
   - After redeploying, open `https://frame-forge-ai-delta.vercel.app/overview` and confirm **Persistence Status** reports `Persisting project records in Supabase PostgreSQL and assets in private bucket "frameforge-assets"`.

---

## Testing and Verification

`package.json` exposes build/lint/migration scripts (no separate Jest/Vitest/Playwright test runner is bundled in the repository):

```bash
npx tsc --noEmit       # Static TypeScript verification
npm run lint           # ESLint verification
npm run build          # Production Next.js build (Turbopack)
npm run start          # Run production build locally
npm run migrate:supabase
```

### Verification Scope

- **Local Production-Build Verification (Completed):**
  - `npx tsc --noEmit`, `npm run lint`, and `npm run build` (`19/19` static/partial routes + `14` API routes) passed cleanly with zero errors.
  - Executed end-to-end against `npx next start` (`NODE_ENV=production`) connected to live Google Gemini (`gemini-3.5-flash-lite`) and Supabase PostgreSQL + Storage (`storage.provider: "supabase"`): screenplay creation, portrait upload/confirmation, environment + storyboard generation, dual continuity audits, historical image delete blocking (`deleted: false`), unreferenced asset deletion (`deleted: true`), private bucket public-URL denial (`HTTP 400`), hard browser refresh persistence, and isolated two-origin browser session verification (`127.0.0.1` vs `localhost`).
- **Live Vercel Verification (`https://frame-forge-ai-delta.vercel.app/`):**
  - Confirmed `GET /overview` and `GET /api/project` return HTTP `200` with zero console errors or HTTP `>= 400` responses.
  - Observed live `/api/project` currently reports `storage.provider: "tmp-ephemeral"` (`persistentAcrossRestarts: false`), meaning Vercel still requires setting `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` (and redeploying) followed by a post-redeploy cross-device smoke test on Vercel.

---

## Known Limitations

- **Vercel Environment Variables Pending for Production:** While the application supports Supabase cloud durability and passed local-server Supabase E2E checks, the current live deployment at `https://frame-forge-ai-delta.vercel.app/` reports `/tmp` ephemeral storage until Supabase credentials are configured and redeployed on Vercel.
- **Single Active Studio Project:** Currently stores and queries one studio workspace (`default-studio-project`) without multi-project switching.
- **No End-User Authentication:** There is no login/account system; access security relies on keeping `SUPABASE_SERVICE_ROLE_KEY` strictly server-side with RLS blocking direct anonymous/authenticated Supabase client queries.
- **No Built-In Image/Video Rendering:** FrameForge AI generates continuity-locked image and video prompts and audits externally generated frames rather than rendering frames inside the app.
- **Legacy Orphaned Local Uploads:** Pre-existing audit records in older local `.frameforge-data/` snapshots whose image files were deleted prior to reference-protected cleanup display graceful `"Original ... file is unavailable"` fallback banners.
- **No Bundled Automated UI Test Runner:** Regression testing relies on `tsc`, `eslint`, `next build`, and manual/scripted E2E verification rather than an automated CI test suite.

---

## Future Roadmap

- Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `FRAMEFORGE_STORAGE_PROVIDER=supabase` to Vercel Production and complete live cross-device cloud verification on `https://frame-forge-ai-delta.vercel.app/`.
- Capture and commit UI screenshots under `docs/screenshots/` for the **Application Preview** section.
- Add end-user authentication (Supabase Auth) and multi-project workspace management scoped per user in RLS policies.
- Add an automated Vitest + Playwright CI suite covering API contracts, storage adapters, and UI persistence flows.
- Explore direct image/video generation and one-click inpainting handoff driven by `Correction-Only Prompt` outputs.

---

## Contributing

1. Fork or branch from `main`.
2. Ensure no secrets (`.env.local`) or local state (`.frameforge-data/`) are staged (`git status`).
3. Run `npx tsc --noEmit`, `npm run lint`, and `npm run build` before opening a pull request.
