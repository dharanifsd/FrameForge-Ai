# FrameForge AI — Devpost Draft Submission

## Project Title
**FrameForge AI**

## Short Tagline
AI-powered film pre-production and visual continuity platform—turning raw screenplays into canonical character profiles, shot blueprints, and multimodal continuity audits.

---

## Problem Statement
Independent filmmakers and AI directors increasingly rely on generative image and video tools, yet pre-production remains fragmented across disconnected spreadsheets, text prompts, and manual visual checks:
- **Identity & wardrobe drift:** Hairstyles, shirt colors, sleeve styling, and small props (such as wristwatches) change unpredictably from shot to shot.
- **Scene & lighting inconsistency:** Environments shift architectural period or lighting mood across cuts.
- **AI hallucination vs. script fidelity:** Standard chat prompts blend screenplay facts with unverified visual assumptions, leaving directors no reliable single source of truth.

## Proposed Solution
**FrameForge AI** unifies pre-production into a grounded four-stage workflow backed by server-side Google Gemini structured outputs and multimodal vision:
1. **Screenplay Intelligence Engine** converts scripts into structured scenes, locations, preliminary shot grammar, and strictly script-grounded character records.
2. **Character Intelligence & Visual Reference System** pairs uploaded reference sheets with multimodal Gemini Vision analysis and script-vs-reference reconciliation to lock **Confirmed** canonical character profiles.
3. **Cinematic Storyboard Engine** builds shot sequences using confirmed character identities, environment reference plates, and project visual style—generating editable, copy-ready image/video prompts with overwrite safeguards.
4. **Continuity Guardian** audits generated frames against canonical character, environment, and storyboard expectations, producing attribute-level continuity scores, evidence-backed discrepancies, occlusion-aware **`Not Assessable`** classifications, and surgical **Correction-Only Prompts** that fix broken attributes while preserving everything already consistent.

---

## How It Works
1. **Analyze Screenplay (`POST /api/analyze`):** Filmmakers paste a script (or load the built-in sample) and extract scenes, locations, preliminary shots, and character profiles (`/`).
2. **Build Canonical Cast Profiles (`/characters/[id]`):** Uploading a portrait or turnaround sheet runs `POST /api/characters/analyze-reference` to inspect directly observable visual attributes and reconcile them against the screenplay, before the filmmaker reviews and confirms the canonical profile.
3. **Direct Scenes & Edit Prompts (`/storyboard`):** `POST /api/storyboard/generate` and `POST /api/storyboard/regenerate-shot` synthesize shot plans with continuous `Start Frame` -> `End Frame` transitions, camera specs, and continuity notes. Manual edits persist via `PATCH /api/storyboard/[sceneId]` (`userEdited: true`) and trigger `409 CONFIRM_OVERWRITE` confirmation checks before regeneration.
4. **Audit Generated Frames (`/continuity`):** Uploading an externally generated shot triggers `POST /api/continuity/analyze`, sending canonical text specs, canonical character/environment images, and the candidate frame to Gemini multimodal reasoning. Normalization guarantees deterministic metric counts and status rules (`pass` / `warning` / `fail`), saving every report and asset in persistent audit history (`GET /api/continuity/reports`).

---

## AI Implementation
- **SDK & Models:** Built on `@google/genai` (`GoogleGenAI`) with server-configured `GEMINI_MODEL` and optional `GEMINI_FALLBACK_MODEL` automatic fallback on `503` unavailability (tested live with `gemini-3.5-flash-lite` across screenplay, storyboard, and multimodal continuity runs).
- **Strict JSON Reliability:** Every AI call uses `responseMimeType: "application/json"` with OpenAPI-compatible `responseSchema` declarations (`src/lib/schemas.ts`) plus post-parse Zod validation.
- **Anti-Hallucination & Occlusion Design:**
  - Script analysis mandates `"Not specified"` for omitted details and explicit labeling of inferences.
  - Reference vision forbids guessing real identities or unseen garments (`"Not visually observable"`).
  - Continuity Guardian enforces `not_assessable` (never false `mismatch`) when wristwatches or wardrobe items are occluded or outside frame bounds, plus targeted **Correction-Only Prompts** that preserve consistent face, hair, trousers, footwear, lighting, and set architecture.

---

## Technology Stack
- **Next.js `16.5.1`** (App Router, Turbopack, Route Handlers, Cache Components)
- **React `19.3.1`** & **TypeScript `^5`**
- **Tailwind CSS `4.3.3`** & **Lucide React `^1.88.0`**
- **Google Gemini API (`@google/genai` `^3.8.0`)**
- **Zod `^4.6.7`**
- **Local Filesystem Storage Adapter** (`LocalFileStorageAdapter` with binary magic-byte upload verification and reference-protected asset cleanup)

---

## Challenges Encountered
1. **Preventing False Continuity Failures on Occlusion:** Early tight crops showing partial bare forearms near frame boundaries led vision models to misread an off-frame wrist as a missing watch (`mismatch` instead of `not_assessable`). Clearer prompt boundaries and chest-up medium-close-up verification confirmed clean `not_assessable` behavior with `0` false issues.
2. **Handling Transient Multimodal API Spikes (`503`):** Real Gemini Vision endpoints experience intermittent high-demand `503` spikes. Implementing stepped retry backoff (`1200ms`, `2400ms`), model availability caching, and optional `GEMINI_FALLBACK_MODEL` fallback stabilized end-to-end execution.
3. **Preserving Historical Audit Thumbnails & Manual Edits:** Replacing active character/environment images initially risked breaking older Audit History previews, and regenerating storyboards risked overwriting custom prompts. Adding `deleteImageIfUnreferenced` and `409 CONFIRM_OVERWRITE` guards resolved both cleanly.

---

## Testing and Limitations
- **Verification Completed:**
  - Static verification (`npx tsc --noEmit`, `npm run lint`, and `npm run build` checks).
  - Live Continuity Guardian API & Chrome browser acceptance testing with real photorealistic test images: hairstyle mismatch detection (`continuity-94ed27f1`), wrist occlusion returning `not_assessable` (`continuity-6cc7815c`), surgical correction-prompt preservation on dual shirt+watch drift (`continuity-21ac0d28`), older Audit History entry inspection, and hard browser refresh persistence.
- **Current Limitations:**
  - Persistence uses local JSON/asset files under `.frameforge-data/` (`tmp/frameforge-data` on Vercel serverless `/tmp`) rather than a multi-tenant cloud database.
  - No user authentication or multi-project management yet (`default-studio-project`).
  - No automated Vitest/Playwright runner bundled in `package.json`.
  - Generates prompts and audits externally created frames rather than rendering images/video directly inside the app.

---

## Team Information & Scope Attribution
- **Team Size:** Solo developer (AI OpenBuild Hackathon).
- **Pre-existing Scaffold:** Initial `create-next-app` baseline commit (`c3cec06`: base Next.js/React/TypeScript/Tailwind/ESLint template).
- **Hackathon Implementation:** Built all application routes, API handlers, Gemini structured/multimodal orchestration, Zod schemas, local storage adapter, UI workspaces, and documentation across Milestones 1–5 (`src/app/api/**`, `src/app/overview|characters|storyboard|continuity/**`, `src/components/**`, `src/lib/**`, `src/types/film.ts`, `docs/**`).

---

## Future Scope
- **Supabase Postgres + Storage Backend:** Implement the existing `ProjectStorageAdapter` interface for durable multi-user cloud persistence.
- **Multi-Project Workspaces & Auth:** Project creation, screenplay versioning, and team sharing.
- **Automated Regression Suite:** End-to-end Playwright + Vitest tests in CI.
- **Direct Inpainting Integration:** One-click image regeneration triggered directly from Continuity Guardian's `Correction-Only Prompt`.
