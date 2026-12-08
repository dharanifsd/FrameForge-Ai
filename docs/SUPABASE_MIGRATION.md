# FrameForge AI — Supabase Production Storage & Vercel Deployment Guide

## 1. Storage Architecture Overview

FrameForge AI preserves one shared `ProjectStorageAdapter` contract (`src/lib/storage/shared.ts`) with two server-side implementations:

- **`LocalFileStorageAdapter`** (`src/lib/storage/project-store.ts`): Default when Supabase server env vars are unset. Stores `.frameforge-data/project.json` and `.frameforge-data/uploads/` on local disk (or `/tmp/frameforge-data` on Vercel if unconfigured).
- **`SupabaseStorageAdapter`** (`src/lib/storage/supabase-store.ts`): Enabled automatically when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set (or forced with `FRAMEFORGE_STORAGE_PROVIDER=supabase`).
  - Relational data (`projects`, `characters`, `environments`, `storyboard_scenes`, `storyboard_shots`, `continuity_reports`, `image_assets`) lives in **Supabase PostgreSQL**.
  - Image bytes live in the **private** Supabase Storage bucket `frameforge-assets`, streamed cleanly through `GET /api/uploads/[id]` so stable `/api/uploads/<uuid>` URLs keep working across characters, environments, storyboards, and historical continuity audits.

---

## 2. Database Schema & Storage Bucket Setup

Run the SQL migrations in order inside your Supabase project's **SQL Editor** (or via `supabase db push`):

1. **Database Schema & Safeguards:** [`supabase/migrations/001_initial_schema.sql`](../supabase/migrations/001_initial_schema.sql)
   - Creates `projects`, `image_assets`, `characters`, `environments`, `storyboard_scenes`, `storyboard_shots`, and `continuity_reports`.
   - Adds `trg_prevent_referenced_image_delete` (`BEFORE DELETE ON image_assets`) to block deletion of any image referenced by historical `continuity_reports`, `characters`, or `environments`.
   - Defines transactional RPC `save_frameforge_project(p_project JSONB)` (restricted to `service_role`) so multi-table project updates commit atomically while preserving existing audit history.
   - Enables Row Level Security (`RLS`) on all 7 tables with zero `anon`/`authenticated` policies, blocking direct browser access.
2. **Private Asset Bucket:** [`supabase/migrations/002_storage_bucket.sql`](../supabase/migrations/002_storage_bucket.sql)
   - Provisions private bucket `frameforge-assets` (`public = false`, `8 MB` file limit, restricted to `image/jpeg`, `image/png`, `image/webp`).
   - Adds storage RLS policy denying anonymous/direct public reads.

---

## 3. Required Environment Variables

Configure these strictly as **server-side** secrets (never expose `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` with `NEXT_PUBLIC_`):

| Variable | Required for Production | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Server-side Google Gemini API key |
| `GEMINI_MODEL` | Yes | Primary Gemini model ID (e.g. `gemini-2.5-flash`) |
| `GEMINI_FALLBACK_MODEL` | Recommended | Secondary Gemini model on `503` unavailability |
| `SUPABASE_URL` | Yes | Supabase project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase Service Role key used only in Next.js Route Handlers |
| `SUPABASE_STORAGE_BUCKET` | Optional | Bucket name (defaults to `frameforge-assets`) |
| `FRAMEFORGE_STORAGE_PROVIDER` | Optional | `auto` (default), `supabase`, or `local` |

---

## 4. Safe Local-to-Supabase Data Migration

To migrate an existing `.frameforge-data/` project safely into Supabase without overwriting existing production records:

1. **Dry-run inspection (safe, no writes):**
   ```bash
   npm run migrate:supabase
   ```
2. **Execute migration (aborts if target project ID already exists in Supabase):**
   ```bash
   npm run migrate:supabase -- --apply
   ```
3. **Manual migration fallback (if production `default-studio-project` already exists):**
   - Inspect `.frameforge-data/project.json` and export needed JSON fragments selectively, or rename the local project ID before running an import rather than overwriting production rows.

---

## 5. Vercel Deployment Steps

1. Run SQL migrations `001_initial_schema.sql` and `002_storage_bucket.sql` in Supabase.
2. Add all required environment variables (`GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=frameforge-assets`, `FRAMEFORGE_STORAGE_PROVIDER=supabase`) in **Vercel -> Project Settings -> Environment Variables** (`Production` and `Preview` as needed).
3. Deploy via `vercel --prod` (or Git integration) **only after** developer approval.
4. Verify post-deploy:
   - Check `/overview` confirms `"Persisting project records in Supabase PostgreSQL and assets in private bucket \"frameforge-assets\"."`
   - Run the end-to-end verification checklist (screenplay analysis, character confirmation, image upload, storyboard generation, continuity report, refresh & second browser session).
