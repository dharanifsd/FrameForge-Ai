# FrameForge AI — System Architecture

## Overview

FrameForge AI is a full-stack Next.js App Router application (`16.5.1`) using React (`19.3.1`), TypeScript, Tailwind CSS (`4.3.3`), Zod (`4.6.7`), and the official Google GenAI SDK (`@google/genai`). It isolates all Gemini AI calls, file validation, and disk persistence inside Next.js Route Handlers (`src/app/api/**`) while maintaining synchronized client workspace state via a React context provider (`ProjectProvider`).

---

## System Architecture Diagram

```mermaid
flowchart LR
  subgraph Client["Client Workspace (React 19 + Next.js App Router)"]
    direction TB
    UI_SP["/ Screenplay Workspace"]
    UI_OV["/overview Studio Hub"]
    UI_CH["/characters & /characters/[id]"]
    UI_SB["/storyboard Director Engine"]
    UI_CG["/continuity Continuity Guardian"]
    CTX["ProjectProvider (React Context + localStorage mirror)"]
    UI_SP & UI_OV & UI_CH & UI_SB & UI_CG <--> CTX
  end

  subgraph API["Next.js Server Route Handlers (src/app/api)"]
    direction TB
    R_PROJ["/api/project & /api/project/style"]
    R_ANA["/api/analyze"]
    R_CHAR["/api/characters/* & /api/environments/[id]"]
    R_SB["/api/storyboard/*"]
    R_CG["/api/continuity/analyze & /reports"]
    R_UP["/api/uploads & /api/uploads/[id]"]
  end

  subgraph Core["Domain & AI Orchestration (src/lib)"]
    direction TB
    SCH["schemas.ts (Zod + Gemini Schema)"]
    CHAR_L["characters.ts"]
    SB_L["storyboard.ts"]
    CONT_L["continuity.ts (Context & Normalization)"]
    GEM["gemini.ts (GoogleGenAI + Retry + Fallback)"]
    STORE["storage/project-store.ts (LocalFileStorageAdapter)"]
    R_ANA & R_CHAR & R_SB & R_CG --> SCH
    R_ANA & R_CHAR --> CHAR_L
    R_SB --> SB_L
    R_CG --> CONT_L
    R_ANA & R_CHAR & R_SB & R_CG --> GEM
    R_PROJ & R_ANA & R_CHAR & R_SB & R_CG & R_UP --> STORE
  end

  subgraph External["External Services & Persistence"]
    direction TB
    GEMINI_API["Google Gemini API (Text + Multimodal Vision)"]
    DISK[".frameforge-data/project.json + uploads/"]
    GEM --> GEMINI_API
    STORE --> DISK
  end

  CTX <-- "JSON / Multipart HTTP" --> API
```

---

## 1. Frontend Architecture

- **Layout & Shared State**: [`src/app/layout.tsx`](../src/app/layout.tsx) wraps all pages in `ProjectProvider` ([`src/components/providers/ProjectProvider.tsx`](../src/components/providers/ProjectProvider.tsx)), which hydrates `ProjectState` from `GET /api/project`, mirrors snapshots to `localStorage` (`frameforge_project_state_v2`), and exposes granular mutators (`applyAnalysisResult`, `updateCharacterInProject`, `updateVisualStyleInProject`, `updateEnvironmentInProject`, `upsertStoryboardInProject`, `prependContinuityReportInProject`).
- **Navigation Shell**: [`Header.tsx`](../src/components/dashboard/Header.tsx) renders responsive navigation links across `/overview`, `/`, `/characters`, `/storyboard`, and `/continuity` with live badge counters inside a React `<Suspense>` boundary.
- **Route Modules**:
  - `/` ([`Workspace.tsx`](../src/components/dashboard/Workspace.tsx)): Two-column screenplay input (`ScreenplayEditor`) + live breakdown (`ProductionIntelligence`).
  - `/overview` ([`OverviewDashboard.tsx`](../src/components/dashboard/OverviewDashboard.tsx)): Readiness summary tiles, character completion progress, and storage provider status.
  - `/characters` & `/characters/[id]` ([`CharactersDashboard.tsx`](../src/components/characters/CharactersDashboard.tsx), [`CharacterDetailView.tsx`](../src/components/characters/CharacterDetailView.tsx), [`ReconciliationPanel.tsx`](../src/components/characters/ReconciliationPanel.tsx)): Character cards, multimodal visual inspection, attribute editor, reconciliation table, and canonical confirmation controls.
  - `/storyboard` ([`StoryboardWorkspace.tsx`](../src/components/storyboard/StoryboardWorkspace.tsx), [`VisualStyleEnvironmentPanel.tsx`](../src/components/storyboard/VisualStyleEnvironmentPanel.tsx), [`StoryboardShotCard.tsx`](../src/components/storyboard/StoryboardShotCard.tsx)): Scene selector, visual style settings, environment reference editor, editable shot cards, and copyable prompts.
  - `/continuity` ([`ContinuityWorkspace.tsx`](../src/components/continuity/ContinuityWorkspace.tsx), [`ContinuityReportView.tsx`](../src/components/continuity/ContinuityReportView.tsx)): Context selectors, frame uploader, side-by-side image comparison with graceful missing-file fallbacks, 6-category attribute breakdown, targeted correction prompts, and Audit History browser.

---

## 2. Backend Architecture

Next.js Route Handlers validate all incoming JSON and multipart requests with Zod schemas ([`src/lib/schemas.ts`](../src/lib/schemas.ts)) before invoking business logic or persistence:
- Standardized JSON error contract (`AnalyzeErrorResponse`: `{ error, code, details? }`) across routes (`VALIDATION_ERROR`, `INVALID_JSON`, `NOT_FOUND`, `CONFIRM_OVERWRITE`, `UPLOAD_ERROR`, `MISSING_API_KEY`, `MISSING_MODEL`, `MODEL_NOT_FOUND`, `MODEL_UNAVAILABLE`, `RATE_LIMITED`, `INVALID_AI_RESPONSE`, `AI_SERVICE_ERROR`).
- Optimistic overwrite guards (`409 CONFIRM_OVERWRITE`) prevent silent replacement of existing storyboards or manually edited shots (`userEdited: true`).

---

## 3. Gemini Integration (`src/lib/gemini.ts`)

1. **Configuration**: Reads `GEMINI_API_KEY`, `GEMINI_MODEL`, and optional `GEMINI_FALLBACK_MODEL` strictly from server `process.env`.
2. **Model Pre-flight (`ensureModelAvailable`)**: Calls `ai.models.get({ model })` once per model per process and caches verified IDs supporting `generateContent`.
3. **Structured Output Pipeline (`runStructuredGeminiCall`)**:
   - Sends system instructions + user prompt/media parts with `responseMimeType: "application/json"` and typed `responseSchema`.
   - Retries transient `500`/`503` errors twice (`1200ms`, `2400ms` delays) via `generateWithRetry`.
   - Falls back to `GEMINI_FALLBACK_MODEL` automatically if the primary model throws `MODEL_UNAVAILABLE`.
   - Strips defensive markdown code fences (`stripJsonCodeFences`), parses JSON, and enforces runtime Zod validation.
   - Sanitizes upstream error messages (`sanitizeErrorText`) to redact potential keys/tokens and suppresses raw upstream `502` error details when `NODE_ENV === "production"`.

---

## 4. Domain Pipelines

### Screenplay Analysis Pipeline (`POST /api/analyze`)
1. Validates screenplay length (`20` to `60,000` characters) via `analyzeRequestSchema`.
2. Calls `analyzeScreenplayWithGemini`, instructing Gemini to return explicitly stated facts and mark missing character attributes as `"Not specified"`.
3. `buildCharactersFromScreenplay` and `buildEnvironmentsFromScreenplay` merge extracted entities with existing profiles while preserving confirmed character/environment metadata.
4. Reconciles existing storyboards cleanly: retains generated storyboards when a scene's normalized location, time of day, and script excerpt remain unchanged.

### Character Intelligence Pipeline (`POST /api/characters/analyze-reference`)
1. Accepts either multipart upload (`file`/`image`) or an existing uploaded `imageId`.
2. `analyzeCharacterReferenceWithGemini` analyzes observable visual attributes (`face_description`, `hair_style`, `hair_color`, `eye_description`, `skin_appearance`, `clothing`, `accessories`, `body_silhouette`, `distinctive_features`) without guessing real identities or demographic labels.
3. `reconcileCharacterIdentityWithGemini` (with deterministic fallback `buildDeterministicReconciliation`) compares script traits against visual observations.
4. Filmmakers edit and confirm (`PATCH /api/characters/[id]`), locking `status: "confirmed"` as the canonical source of truth.

### Storyboard Generation Pipeline (`POST /api/storyboard/generate` & `regenerate-shot`)
1. Resolves active scene heading, script excerpt, environment profile (plus attached environment image if present), global `visualStyle`, and scene character profiles via `buildCharacterContextPayload`.
2. `generateSceneStoryboardWithGemini` generates shots with `startFrame`, `endFrame`, camera framing, `imagePrompt`, `videoPrompt`, and `continuityNotes` separating screenplay facts from inferred cinematography.
3. `assignServerShotIds` mints deterministic/unique shot IDs server-side.
4. `regenerateSingleShotWithGemini` incorporates `previousShot` and `nextShot` framing context to preserve scene flow during single-shot regeneration.

### Continuity Analysis Pipeline (`POST /api/continuity/analyze`)
1. Loads the target character, environment profile + optional image, selected storyboard shot, and uploaded generated frame.
2. `buildContinuityContextPayload` assembles canonical visual specs, screenplay baseline, shot expectations, and availability flags for supplied reference images.
3. `analyzeContinuityWithGemini` evaluates 6 structured categories (`character_appearance`, `clothing`, `accessories`, `environment`, `lighting`, `shot_continuity`), enforcing strict occlusion rules (`not_assessable` instead of guessing when an attribute is blocked or cropped out of frame).
4. `normalizeContinuityAnalysis` reconciles metric counts (`consistent_count`, `issue_count`, `not_assessable_count`), deduplicates unassessable lists, ensures `overall_status` consistency (`pass`, `warning`, `fail`), and persists `ContinuityReportRecord` to `project.continuityReports`.

---

## 5. Data Persistence & Image Handling

- **Storage Interface (`ProjectStorageAdapter` in `src/lib/storage/project-store.ts`)**: Currently implemented by `LocalFileStorageAdapter`.
  - **Local runtime**: Writes project state atomically (`.tmp` write + `fs.rename`) to `.frameforge-data/project.json` and images + `.meta.json` under `.frameforge-data/uploads/`.
  - **Serverless (`VERCEL` env set)**: Automatically targets `os.tmpdir()/frameforge-data` and surfaces `persistentAcrossRestarts: false` via `GET /api/project` storage diagnostics.
- **Reference-Safe Deletion (`deleteImageIfUnreferenced`)**: Before deleting an image on replacement or removal, verifies the `imageId` is not referenced by any character, environment, or historical `continuityReports` entry so older Audit History snapshots stay inspectable.
- **Upload Validation (`validateImageUpload`)**:
  - Enforces non-empty buffers up to `8 MB` (`MAX_IMAGE_SIZE_BYTES`).
  - Validates declared MIME type (`image/jpeg`, `image/png`, `image/webp`) AND inspects binary magic headers (`detectImageMimeFromBytes`) to reject spoofed file extensions.
  - Validates asset IDs in `/api/uploads/[id]` via `sanitizeImageId` (`/^[a-zA-Z0-9_-]{8,64}$/`) to prevent path traversal.

---

## 6. API Security Summary

- **No Client Secret Exposure**: `GEMINI_API_KEY`, `GEMINI_MODEL`, and `GEMINI_FALLBACK_MODEL` are accessed only in server modules (`src/lib/gemini.ts`); zero `NEXT_PUBLIC_*` secret variables exist.
- **Repository Hygiene**: `.env*` and `/.frameforge-data/` are excluded in `.gitignore` while `.env.example` provides safe setup defaults.
- **Boundary Validation**: All Route Handlers validate JSON parsing and enforce Zod schemas prior to storage writes or AI calls.
- **Sanitized Production Errors**: Provider errors strip credential strings (`AIza...`, `?key=...`, `Bearer ...`), and unexpected `502` raw upstream details are omitted in production mode.
