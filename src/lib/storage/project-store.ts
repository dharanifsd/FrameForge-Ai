import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  DEFAULT_VISUAL_STYLE,
  MAX_IMAGE_SIZE_BYTES,
  projectStateSchema,
  type AllowedImageMimeType,
} from "@/lib/schemas";
import type {
  CharacterProfile,
  ProjectState,
  StorageStatusInfo,
} from "@/types/film";

export interface StoredImageRecord {
  id: string;
  mimeType: AllowedImageMimeType;
  sizeBytes: number;
  originalName: string;
  createdAt: string;
}

export interface ProjectStorageAdapter {
  getStorageInfo(): Promise<StorageStatusInfo>;
  getProject(): Promise<ProjectState>;
  saveProject(project: ProjectState): Promise<ProjectState>;
  getCharacter(id: string): Promise<CharacterProfile | null>;
  upsertCharacter(character: CharacterProfile): Promise<CharacterProfile>;
  saveImage(params: {
    buffer: Buffer;
    mimeType: AllowedImageMimeType;
    originalName: string;
  }): Promise<StoredImageRecord>;
  readImage(
    id: string
  ): Promise<{ buffer: Buffer; meta: StoredImageRecord } | null>;
  deleteImage(id: string): Promise<boolean>;
}

const DEFAULT_PROJECT_ID = "default-studio-project";

export function createEmptyProjectState(): ProjectState {
  return {
    id: DEFAULT_PROJECT_ID,
    screenplay: "",
    analysis: null,
    stats: null,
    model: null,
    characters: [],
    visualStyle: { ...DEFAULT_VISUAL_STYLE },
    environments: [],
    storyboards: {},
    continuityReports: [],
    updatedAt: new Date().toISOString(),
  };
}

export function detectImageMimeFromBytes(
  buffer: Buffer
): AllowedImageMimeType | null {
  if (buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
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

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

export function validateImageUpload(
  buffer: Buffer,
  declaredMimeType: string
): { valid: true; mimeType: AllowedImageMimeType } | { valid: false; error: string } {
  if (buffer.length === 0) {
    return { valid: false, error: "Uploaded image file is empty." };
  }

  if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      error: "Image exceeds the 8 MB maximum upload limit.",
    };
  }

  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(declaredMimeType as AllowedImageMimeType)
  ) {
    return {
      valid: false,
      error: "Unsupported image format. Only JPEG, PNG, and WebP are accepted.",
    };
  }

  const detectedMime = detectImageMimeFromBytes(buffer);
  if (!detectedMime) {
    return {
      valid: false,
      error:
        "File contents do not match a valid JPEG, PNG, or WebP image.",
    };
  }

  if (detectedMime !== declaredMimeType) {
    return {
      valid: false,
      error: `Image MIME type (${declaredMimeType}) does not match file signature (${detectedMime}).`,
    };
  }

  return { valid: true, mimeType: detectedMime };
}

function getExtensionForMime(mimeType: AllowedImageMimeType): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
  }
}

function sanitizeImageId(rawId: string): string | null {
  return /^[a-zA-Z0-9_-]{8,64}$/.test(rawId) ? rawId : null;
}

class LocalFileStorageAdapter implements ProjectStorageAdapter {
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
        note: "Running with temporary serverless storage (/tmp). Configure Supabase Database & Storage for durable cloud persistence.",
      };
    }

    return {
      provider: "local-filesystem",
      persistentAcrossRestarts: true,
      note: "Persisting project metadata and reference images locally in .frameforge-data/. Modular storage interface is ready for Supabase.",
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

export const projectStorage: ProjectStorageAdapter =
  new LocalFileStorageAdapter();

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
