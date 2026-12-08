import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {
  projectStateSchema,
  type AllowedImageMimeType,
} from "@/lib/schemas";
import type {
  CharacterProfile,
  ProjectState,
  StorageStatusInfo,
} from "@/types/film";
import {
  createEmptyProjectState,
  detectImageMimeFromBytes,
  getExtensionForMime,
  sanitizeImageId,
  validateImageUpload,
  type ProjectStorageAdapter,
  type StoredImageRecord,
} from "./shared";
import {
  hasSupabaseServerConfig,
  SupabaseStorageAdapter,
} from "./supabase-store";

export {
  createEmptyProjectState,
  detectImageMimeFromBytes,
  getExtensionForMime,
  sanitizeImageId,
  validateImageUpload,
  type ProjectStorageAdapter,
  type StoredImageRecord,
};

export class LocalFileStorageAdapter implements ProjectStorageAdapter {
  private resolvedRoot: string | null = null;
  private isEphemeralTmp = false;

  private async getRootDir(): Promise<string> {
    if (this.resolvedRoot) {
      return this.resolvedRoot;
    }

    const preferredRoot = process.env.VERCEL
      ? path.join(os.tmpdir(), "frameforge-data")
      : path.join(process.cwd(), ".frameforge-data");

    try {
      await fs.mkdir(path.join(preferredRoot, "uploads"), { recursive: true });
      this.resolvedRoot = preferredRoot;
      this.isEphemeralTmp = Boolean(process.env.VERCEL);
      return preferredRoot;
    } catch {
      const tmpFallback = path.join(os.tmpdir(), "frameforge-data");
      await fs.mkdir(path.join(tmpFallback, "uploads"), { recursive: true });
      this.resolvedRoot = tmpFallback;
      this.isEphemeralTmp = true;
      return tmpFallback;
    }
  }

  async getStorageInfo(): Promise<StorageStatusInfo> {
    await this.getRootDir();
    if (this.isEphemeralTmp) {
      return {
        provider: "tmp-ephemeral",
        persistentAcrossRestarts: false,
        note: "Running with temporary serverless storage (/tmp). Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for durable cloud persistence.",
      };
    }

    return {
      provider: "local-filesystem",
      persistentAcrossRestarts: true,
      note: "Persisting project metadata and reference images locally in .frameforge-data/. Configure Supabase env vars to enable cloud storage.",
    };
  }

  async getProject(): Promise<ProjectState> {
    const root = await this.getRootDir();
    const projectFile = path.join(root, "project.json");

    try {
      const raw = await fs.readFile(projectFile, "utf8");
      const parsed = projectStateSchema.safeParse(JSON.parse(raw));
      if (parsed.success) {
        return parsed.data;
      }
      return createEmptyProjectState();
    } catch {
      return createEmptyProjectState();
    }
  }

  async saveProject(project: ProjectState): Promise<ProjectState> {
    const root = await this.getRootDir();
    const projectFile = path.join(root, "project.json");
    const nextState: ProjectState = {
      ...project,
      updatedAt: new Date().toISOString(),
    };
    const tmpFile = `${projectFile}.${process.pid}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(nextState, null, 2), "utf8");
    await fs.rename(tmpFile, projectFile);
    return nextState;
  }

  async getCharacter(id: string): Promise<CharacterProfile | null> {
    const project = await this.getProject();
    return project.characters.find((c) => c.id === id) ?? null;
  }

  async upsertCharacter(
    character: CharacterProfile
  ): Promise<CharacterProfile> {
    const project = await this.getProject();
    const idx = project.characters.findIndex((c) => c.id === character.id);
    const updatedCharacter: CharacterProfile = {
      ...character,
      updatedAt: new Date().toISOString(),
    };

    const nextCharacters = [...project.characters];
    if (idx >= 0) {
      nextCharacters[idx] = updatedCharacter;
    } else {
      nextCharacters.push(updatedCharacter);
    }

    await this.saveProject({
      ...project,
      characters: nextCharacters,
    });

    return updatedCharacter;
  }

  async saveImage(params: {
    buffer: Buffer;
    mimeType: AllowedImageMimeType;
    originalName: string;
  }): Promise<StoredImageRecord> {
    const root = await this.getRootDir();
    const uploadsDir = path.join(root, "uploads");
    const id = crypto.randomUUID();
    const ext = getExtensionForMime(params.mimeType);

    const meta: StoredImageRecord = {
      id,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
      originalName: params.originalName,
      createdAt: new Date().toISOString(),
    };

    await fs.writeFile(path.join(uploadsDir, `${id}.${ext}`), params.buffer);
    await fs.writeFile(
      path.join(uploadsDir, `${id}.meta.json`),
      JSON.stringify(meta, null, 2),
      "utf8"
    );

    return meta;
  }

  async readImage(
    rawId: string
  ): Promise<{ buffer: Buffer; meta: StoredImageRecord } | null> {
    const id = sanitizeImageId(rawId);
    if (!id) return null;

    const root = await this.getRootDir();
    const uploadsDir = path.join(root, "uploads");
    const metaPath = path.join(uploadsDir, `${id}.meta.json`);

    try {
      const metaRaw = await fs.readFile(metaPath, "utf8");
      const meta = JSON.parse(metaRaw) as StoredImageRecord;
      const ext = getExtensionForMime(meta.mimeType);
      const buffer = await fs.readFile(path.join(uploadsDir, `${id}.${ext}`));
      return { buffer, meta };
    } catch {
      return null;
    }
  }

  async deleteImage(rawId: string): Promise<boolean> {
    const id = sanitizeImageId(rawId);
    if (!id) return false;

    const root = await this.getRootDir();
    const uploadsDir = path.join(root, "uploads");
    const metaPath = path.join(uploadsDir, `${id}.meta.json`);

    try {
      const metaRaw = await fs.readFile(metaPath, "utf8");
      const meta = JSON.parse(metaRaw) as StoredImageRecord;
      const ext = getExtensionForMime(meta.mimeType);
      await fs.unlink(path.join(uploadsDir, `${id}.${ext}`)).catch(() => {});
      await fs.unlink(metaPath).catch(() => {});
      return true;
    } catch {
      return false;
    }
  }
}

export type StorageProviderMode = "auto" | "local" | "supabase";

export function resolveStorageProviderMode(): StorageProviderMode {
  const raw = process.env.FRAMEFORGE_STORAGE_PROVIDER?.trim().toLowerCase();
  if (raw === "local" || raw === "supabase") {
    return raw;
  }
  return "auto";
}

let cachedLocalAdapter: LocalFileStorageAdapter | null = null;
let cachedSupabaseAdapter: SupabaseStorageAdapter | null = null;
let cachedSupabaseConfigKey: string | null = null;

export function getActiveStorageAdapter(): ProjectStorageAdapter {
  const mode = resolveStorageProviderMode();
  const useSupabase =
    mode === "supabase" || (mode === "auto" && hasSupabaseServerConfig());

  if (useSupabase) {
    const key = `${process.env.SUPABASE_URL ?? ""}|${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}|${process.env.SUPABASE_STORAGE_BUCKET ?? ""}`;
    if (!cachedSupabaseAdapter || cachedSupabaseConfigKey !== key) {
      cachedSupabaseAdapter = new SupabaseStorageAdapter();
      cachedSupabaseConfigKey = key;
    }
    return cachedSupabaseAdapter;
  }

  if (!cachedLocalAdapter) {
    cachedLocalAdapter = new LocalFileStorageAdapter();
  }
  return cachedLocalAdapter;
}

export const projectStorage: ProjectStorageAdapter = {
  getStorageInfo: () => getActiveStorageAdapter().getStorageInfo(),
  getProject: () => getActiveStorageAdapter().getProject(),
  saveProject: (project) => getActiveStorageAdapter().saveProject(project),
  getCharacter: (id) => getActiveStorageAdapter().getCharacter(id),
  upsertCharacter: (character) =>
    getActiveStorageAdapter().upsertCharacter(character),
  saveImage: (params) => getActiveStorageAdapter().saveImage(params),
  readImage: (id) => getActiveStorageAdapter().readImage(id),
  deleteImage: (id) => getActiveStorageAdapter().deleteImage(id),
};

/**
 * Deletes an uploaded image only if it is no longer referenced by any historical
 * continuity audit report (or other active entities when specified).
 * This guarantees older Audit History entries never lose their reference or
 * generated-frame thumbnails when a filmmaker replaces active references.
 */
export async function deleteImageIfUnreferenced(
  imageId: string,
  options?: { ignoreCharacterId?: string; ignoreEnvironmentId?: string }
): Promise<boolean> {
  const project = await projectStorage.getProject();

  const referencedInHistory = project.continuityReports.some(
    (rep) =>
      rep.generatedFrameImageId === imageId ||
      rep.canonicalReferenceImageId === imageId ||
      rep.environmentReferenceImageId === imageId
  );
  if (referencedInHistory) {
    return false;
  }

  const referencedByCharacter = project.characters.some(
    (c) =>
      c.id !== options?.ignoreCharacterId && c.referenceImageId === imageId
  );
  if (referencedByCharacter) {
    return false;
  }

  const referencedByEnvironment = project.environments.some(
    (e) =>
      e.id !== options?.ignoreEnvironmentId && e.referenceImageId === imageId
  );
  if (referencedByEnvironment) {
    return false;
  }

  return projectStorage.deleteImage(imageId);
}
