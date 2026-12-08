import {
  ALLOWED_IMAGE_MIME_TYPES,
  DEFAULT_VISUAL_STYLE,
  MAX_IMAGE_SIZE_BYTES,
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

export const DEFAULT_PROJECT_ID = "default-studio-project";
export const DEFAULT_SUPABASE_BUCKET = "frameforge-assets";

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

export function getExtensionForMime(mimeType: AllowedImageMimeType): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
  }
}

export function sanitizeImageId(rawId: string): string | null {
  return /^[a-zA-Z0-9_-]{8,64}$/.test(rawId) ? rawId : null;
}
