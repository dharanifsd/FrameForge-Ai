#!/usr/bin/env node
/**
 * FrameForge AI — Safe Local-to-Supabase Migration Tool
 *
 * Reads local persistence data from `.frameforge-data/project.json` and
 * `.frameforge-data/uploads/`, validates binary images, checks remote Supabase
 * state for existing production records (never overwriting production data),
 * uploads asset files preserving their exact UUIDs and `/api/uploads/<id>` paths,
 * and persists relational records via `save_frameforge_project`.
 *
 * Usage:
 *   node scripts/migrate-local-to-supabase.mjs            # Dry-run inspection (safe, no writes)
 *   node scripts/migrate-local-to-supabase.mjs --apply    # Execute migration (aborts if target project exists)
 */

import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const DEFAULT_BUCKET = "frameforge-assets";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function loadDotEnvLocalSyncFallback(envRaw) {
  for (const line of envRaw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function getExtForMime(mimeType) {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return null;
}

function detectMime(buffer) {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const rootDir = process.cwd();
  const dataDir = path.join(rootDir, ".frameforge-data");
  const uploadsDir = path.join(dataDir, "uploads");
  const projectFile = path.join(dataDir, "project.json");

  // Load .env.local if variables are not already exported in shell
  try {
    const envRaw = await fs.readFile(path.join(rootDir, ".env.local"), "utf8");
    loadDotEnvLocalSyncFallback(envRaw);
  } catch {
    // Optional if variables come from environment
  }

  let project;
  try {
    const raw = await fs.readFile(projectFile, "utf8");
    project = JSON.parse(raw);
  } catch (err) {
    console.error(
      `No readable local project found at ${projectFile}: ${err instanceof Error ? err.message : String(err)}`
    );
    process.exitCode = 1;
    return;
  }

  let metaEntries = [];
  try {
    const files = await fs.readdir(uploadsDir);
    metaEntries = files.filter((f) => f.endsWith(".meta.json"));
  } catch {
    metaEntries = [];
  }

  const assets = [];
  const warnings = [];
  for (const metaFile of metaEntries) {
    const metaPath = path.join(uploadsDir, metaFile);
    try {
      const meta = JSON.parse(await fs.readFile(metaPath, "utf8"));
      const ext = getExtForMime(meta.mimeType);
      if (!ext) {
        warnings.push(`Skipping ${meta.id}: unsupported MIME ${meta.mimeType}`);
        continue;
      }
      const binPath = path.join(uploadsDir, `${meta.id}.${ext}`);
      const buffer = await fs.readFile(binPath);
      const detected = detectMime(buffer);
      if (
        buffer.length === 0 ||
        buffer.length > MAX_IMAGE_BYTES ||
        detected !== meta.mimeType
      ) {
        warnings.push(
          `Skipping ${meta.id}: binary verification failed (declared=${meta.mimeType}, detected=${detected}, size=${buffer.length})`
        );
        continue;
      }
      assets.push({ meta, ext, buffer });
    } catch (err) {
      warnings.push(
        `Skipping unreadable upload metadata ${metaFile}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  const assetIdsOnDisk = new Set(assets.map((a) => a.meta.id));
  for (const rep of project.continuityReports ?? []) {
    for (const refId of [
      rep.canonicalReferenceImageId,
      rep.environmentReferenceImageId,
      rep.generatedFrameImageId,
    ]) {
      if (refId && !assetIdsOnDisk.has(refId)) {
        warnings.push(
          `Historical report ${rep.id} references missing local upload ${refId} (its record will still migrate; visual fallback applies in UI).`
        );
      }
    }
  }

  console.log("=== FrameForge Local -> Supabase Migration Summary ===");
  console.log(`Mode: ${apply ? "APPLY (live writes)" : "DRY-RUN (read-only)"}`);
  console.log(`Project ID: ${project.id}`);
  console.log(`Characters: ${(project.characters ?? []).length}`);
  console.log(`Environments: ${(project.environments ?? []).length}`);
  console.log(
    `Storyboard scenes: ${Object.keys(project.storyboards ?? {}).length}`
  );
  console.log(
    `Continuity reports: ${(project.continuityReports ?? []).length}`
  );
  console.log(`Valid local image assets ready: ${assets.length}`);
  if (warnings.length > 0) {
    console.log(`Warnings (${warnings.length}):`);
    for (const w of warnings) console.log(`  - ${w}`);
  }

  if (!apply) {
    console.log(
      "\nDry-run complete. No remote changes were made. Re-run with --apply once Supabase credentials and migrations are ready."
    );
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket =
    process.env.SUPABASE_STORAGE_BUCKET?.trim() || DEFAULT_BUCKET;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Set them before running with --apply."
    );
    process.exitCode = 1;
    return;
  }

  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Safety guard: NEVER overwrite an existing production project record
  const { data: existingProject, error: checkError } = await client
    .from("projects")
    .select("id, updated_at")
    .eq("id", project.id)
    .maybeSingle();

  if (checkError) {
    console.error(`Failed querying target Supabase project: ${checkError.message}`);
    process.exitCode = 1;
    return;
  }

  if (existingProject) {
    console.error(
      `ABORTED: Project "${project.id}" already exists in Supabase (updated_at=${existingProject.updated_at}). Migration refuses to overwrite existing production records.`
    );
    process.exitCode = 2;
    return;
  }

  let uploadedCount = 0;
  for (const item of assets) {
    const storagePath = `projects/${project.id}/${item.meta.id}.${item.ext}`;
    const { data: existingAsset } = await client
      .from("image_assets")
      .select("id")
      .eq("id", item.meta.id)
      .maybeSingle();

    if (existingAsset) {
      continue;
    }

    const { error: upErr } = await client.storage
      .from(bucket)
      .upload(storagePath, item.buffer, {
        contentType: item.meta.mimeType,
        upsert: false,
      });

    if (upErr && !String(upErr.message).toLowerCase().includes("already exists")) {
      console.error(
        `Failed uploading asset ${item.meta.id}: ${upErr.message}`
      );
      process.exitCode = 1;
      return;
    }

    const { error: metaErr } = await client.from("image_assets").insert({
      id: item.meta.id,
      project_id: null,
      bucket_id: bucket,
      storage_path: storagePath,
      mime_type: item.meta.mimeType,
      size_bytes: item.buffer.length,
      original_name: item.meta.originalName || "reference-image",
      created_at: item.meta.createdAt || new Date().toISOString(),
    });

    if (metaErr) {
      console.error(
        `Failed inserting image_assets row ${item.meta.id}: ${metaErr.message}`
      );
      process.exitCode = 1;
      return;
    }
    uploadedCount += 1;
  }

  const { error: rpcError } = await client.rpc("save_frameforge_project", {
    p_project: project,
  });

  if (rpcError) {
    console.error(`Failed saving project via RPC: ${rpcError.message}`);
    process.exitCode = 1;
    return;
  }

  // Associate migrated image_assets rows with the newly created project
  if (assets.length > 0) {
    await client
      .from("image_assets")
      .update({ project_id: project.id })
      .in(
        "id",
        assets.map((a) => a.meta.id)
      );
  }

  console.log(
    `\nMigration complete: uploaded ${uploadedCount} image assets to "${bucket}" and saved project "${project.id}".`
  );
}

main().catch((err) => {
  console.error("Unexpected migration error:", err);
  process.exitCode = 1;
});
