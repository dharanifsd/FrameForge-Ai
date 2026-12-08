import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_VISUAL_STYLE,
  projectStateSchema,
  type AllowedImageMimeType,
} from "@/lib/schemas";
import type {
  CharacterProfile,
  ContinuityReportRecord,
  EnvironmentProfile,
  ProjectState,
  StorageStatusInfo,
  StoryboardScene,
  StoryboardShot,
} from "@/types/film";
import {
  createEmptyProjectState,
  DEFAULT_PROJECT_ID,
  DEFAULT_SUPABASE_BUCKET,
  getExtensionForMime,
  sanitizeImageId,
  type ProjectStorageAdapter,
  type StoredImageRecord,
} from "./shared";

interface ProjectRow {
  id: string;
  screenplay: string;
  analysis_json: ProjectState["analysis"] | null;
  stats_json: ProjectState["stats"] | null;
  model: string | null;
  visual_style_json: ProjectState["visualStyle"] | null;
  updated_at: string;
}

interface CharacterRow {
  project_id: string;
  id: string;
  name: string;
  screenplay_identity_json: CharacterProfile["screenplayIdentity"];
  visual_identity_json: CharacterProfile["visualIdentity"];
  reconciliation_json: CharacterProfile["reconciliation"] | null;
  reference_image_id: string | null;
  reference_image_url: string | null;
  status: CharacterProfile["status"];
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface EnvironmentRow {
  project_id: string;
  id: string;
  location_name: string;
  interior_or_exterior: EnvironmentProfile["interiorOrExterior"];
  time_of_day: string;
  architectural_characteristics: string;
  background_elements: string;
  lighting: string;
  color_palette: string;
  important_props_json: string[];
  reference_image_id: string | null;
  reference_image_url: string | null;
  notes: string | null;
  sort_order: number;
  updated_at: string;
}

interface StoryboardSceneRow {
  id: string;
  project_id: string;
  scene_id: string;
  scene_number: number;
  scene_title: string;
  scene_overview: string;
  environment_id: string;
  status: StoryboardScene["status"];
  model: string | null;
  created_at: string;
  updated_at: string;
}

interface StoryboardShotRow {
  id: string;
  project_id: string;
  scene_id: string;
  shot_number: number;
  shot_type: string;
  camera_angle: string;
  camera_movement: string;
  lens_suggestion: string;
  composition: string;
  shot_purpose: string;
  characters_json: string[];
  character_actions: string;
  dialogue: string;
  sound_design: string;
  start_frame_json: StoryboardShot["startFrame"];
  end_frame_json: StoryboardShot["endFrame"];
  image_prompt: string;
  video_prompt: string;
  continuity_notes_json: string[];
  user_edited: boolean;
}

interface ContinuityReportRow {
  id: string;
  project_id: string;
  project_name: string | null;
  character_id: string;
  character_name: string;
  scene_id: string;
  scene_number: number | null;
  scene_title: string;
  shot_id: string;
  shot_number: number;
  canonical_reference_image_id: string | null;
  canonical_reference_image_url: string | null;
  environment_reference_image_id: string | null;
  environment_reference_image_url: string | null;
  generated_frame_image_id: string;
  generated_frame_image_url: string;
  analysis_json: ContinuityReportRecord["analysis"];
  model: string;
  created_at: string;
}

interface ImageAssetRow {
  id: string;
  bucket_id: string;
  storage_path: string;
  mime_type: AllowedImageMimeType;
  size_bytes: number;
  original_name: string;
  created_at: string;
}

export function getSupabaseServerConfig(): {
  url: string;
  serviceRoleKey: string;
  bucket: string;
} {
  if (typeof window !== "undefined") {
    throw new Error(
      "Supabase server storage configuration cannot be accessed in the browser."
    );
  }

  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket =
    process.env.SUPABASE_STORAGE_BUCKET?.trim() || DEFAULT_SUPABASE_BUCKET;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY server environment variables."
    );
  }

  return { url, serviceRoleKey, bucket };
}

export function hasSupabaseServerConfig(): boolean {
  if (typeof window !== "undefined") {
    return false;
  }
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

function mapCharacterRow(row: CharacterRow): CharacterProfile {
  return {
    id: row.id,
    name: row.name,
    screenplayIdentity: row.screenplay_identity_json,
    visualIdentity: row.visual_identity_json,
    reconciliation: row.reconciliation_json ?? undefined,
    referenceImageId: row.reference_image_id ?? undefined,
    referenceImageUrl: row.reference_image_url ?? undefined,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function mapEnvironmentRow(row: EnvironmentRow): EnvironmentProfile {
  return {
    id: row.id,
    locationName: row.location_name,
    interiorOrExterior: row.interior_or_exterior,
    timeOfDay: row.time_of_day,
    architecturalCharacteristics: row.architectural_characteristics,
    backgroundElements: row.background_elements,
    lighting: row.lighting,
    colorPalette: row.color_palette,
    importantProps: Array.isArray(row.important_props_json)
      ? row.important_props_json
      : [],
    referenceImageId: row.reference_image_id ?? undefined,
    referenceImageUrl: row.reference_image_url ?? undefined,
    notes: row.notes ?? undefined,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function mapShotRow(row: StoryboardShotRow): StoryboardShot {
  return {
    id: row.id,
    sceneId: row.scene_id,
    shotNumber: row.shot_number,
    shotType: row.shot_type,
    cameraAngle: row.camera_angle,
    cameraMovement: row.camera_movement,
    lensSuggestion: row.lens_suggestion,
    composition: row.composition,
    shotPurpose: row.shot_purpose,
    characters: Array.isArray(row.characters_json) ? row.characters_json : [],
    characterActions: row.character_actions,
    dialogue: row.dialogue,
    soundDesign: row.sound_design,
    startFrame: row.start_frame_json,
    endFrame: row.end_frame_json,
    imagePrompt: row.image_prompt,
    videoPrompt: row.video_prompt,
    continuityNotes: Array.isArray(row.continuity_notes_json)
      ? row.continuity_notes_json
      : [],
    userEdited: Boolean(row.user_edited),
  };
}

function mapContinuityReportRow(
  row: ContinuityReportRow
): ContinuityReportRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    projectName: row.project_name ?? undefined,
    characterId: row.character_id,
    characterName: row.character_name,
    sceneId: row.scene_id,
    sceneNumber: row.scene_number ?? undefined,
    sceneTitle: row.scene_title,
    shotId: row.shot_id,
    shotNumber: row.shot_number,
    canonicalReferenceImageId: row.canonical_reference_image_id ?? undefined,
    canonicalReferenceImageUrl: row.canonical_reference_image_url ?? undefined,
    environmentReferenceImageId: row.environment_reference_image_id ?? undefined,
    environmentReferenceImageUrl:
      row.environment_reference_image_url ?? undefined,
    generatedFrameImageId: row.generated_frame_image_id,
    generatedFrameImageUrl: row.generated_frame_image_url,
    analysis: row.analysis_json,
    model: row.model,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export class SupabaseStorageAdapter implements ProjectStorageAdapter {
  private readonly client: SupabaseClient;
  private readonly bucket: string;

  constructor(options?: { client?: SupabaseClient; bucket?: string }) {
    if (options?.client) {
      this.client = options.client;
      this.bucket =
        options.bucket ??
        process.env.SUPABASE_STORAGE_BUCKET?.trim() ??
        DEFAULT_SUPABASE_BUCKET;
      return;
    }

    const config = getSupabaseServerConfig();
    this.bucket = options?.bucket ?? config.bucket;
    this.client = createClient(config.url, config.serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  async getStorageInfo(): Promise<StorageStatusInfo> {
    return {
      provider: "supabase",
      persistentAcrossRestarts: true,
      note: `Persisting project records in Supabase PostgreSQL and assets in private bucket "${this.bucket}".`,
    };
  }

  async getProject(): Promise<ProjectState> {
    const [
      projectRes,
      charsRes,
      envsRes,
      scenesRes,
      shotsRes,
      reportsRes,
    ] = await Promise.all([
      this.client
        .from("projects")
        .select("*")
        .eq("id", DEFAULT_PROJECT_ID)
        .maybeSingle<ProjectRow>(),
      this.client
        .from("characters")
        .select("*")
        .eq("project_id", DEFAULT_PROJECT_ID)
        .order("sort_order", { ascending: true })
        .returns<CharacterRow[]>(),
      this.client
        .from("environments")
        .select("*")
        .eq("project_id", DEFAULT_PROJECT_ID)
        .order("sort_order", { ascending: true })
        .returns<EnvironmentRow[]>(),
      this.client
        .from("storyboard_scenes")
        .select("*")
        .eq("project_id", DEFAULT_PROJECT_ID)
        .order("scene_number", { ascending: true })
        .returns<StoryboardSceneRow[]>(),
      this.client
        .from("storyboard_shots")
        .select("*")
        .eq("project_id", DEFAULT_PROJECT_ID)
        .order("shot_number", { ascending: true })
        .returns<StoryboardShotRow[]>(),
      this.client
        .from("continuity_reports")
        .select("*")
        .eq("project_id", DEFAULT_PROJECT_ID)
        .order("created_at", { ascending: false })
        .returns<ContinuityReportRow[]>(),
    ]);

    if (projectRes.error) {
      throw new Error(
        `Supabase failed to load project: ${projectRes.error.message}`
      );
    }

    if (!projectRes.data) {
      return createEmptyProjectState();
    }

    for (const [label, res] of [
      ["characters", charsRes],
      ["environments", envsRes],
      ["storyboard_scenes", scenesRes],
      ["storyboard_shots", shotsRes],
      ["continuity_reports", reportsRes],
    ] as const) {
      if (res.error) {
        throw new Error(
          `Supabase failed to load ${label}: ${res.error.message}`
        );
      }
    }

    const shotsByScene = new Map<string, StoryboardShot[]>();
    for (const shotRow of shotsRes.data ?? []) {
      const mapped = mapShotRow(shotRow);
      const list = shotsByScene.get(shotRow.scene_id) ?? [];
      list.push(mapped);
      shotsByScene.set(shotRow.scene_id, list);
    }

    const storyboards: Record<string, StoryboardScene> = {};
    for (const sceneRow of scenesRes.data ?? []) {
      storyboards[sceneRow.scene_id] = {
        id: sceneRow.id,
        projectId: sceneRow.project_id,
        sceneId: sceneRow.scene_id,
        sceneNumber: sceneRow.scene_number,
        sceneTitle: sceneRow.scene_title,
        sceneOverview: sceneRow.scene_overview,
        environmentId: sceneRow.environment_id,
        shots: shotsByScene.get(sceneRow.scene_id) ?? [],
        status: sceneRow.status,
        model: sceneRow.model ?? undefined,
        createdAt: new Date(sceneRow.created_at).toISOString(),
        updatedAt: new Date(sceneRow.updated_at).toISOString(),
      };
    }

    const hydrated: ProjectState = {
      id: projectRes.data.id,
      screenplay: projectRes.data.screenplay ?? "",
      analysis: projectRes.data.analysis_json ?? null,
      stats: projectRes.data.stats_json ?? null,
      model: projectRes.data.model ?? null,
      characters: (charsRes.data ?? []).map(mapCharacterRow),
      visualStyle: projectRes.data.visual_style_json ?? {
        ...DEFAULT_VISUAL_STYLE,
      },
      environments: (envsRes.data ?? []).map(mapEnvironmentRow),
      storyboards,
      continuityReports: (reportsRes.data ?? []).map(mapContinuityReportRow),
      updatedAt: new Date(projectRes.data.updated_at).toISOString(),
    };

    const parsed = projectStateSchema.safeParse(hydrated);
    if (!parsed.success) {
      throw new Error(
        `Supabase returned project data failing schema validation: ${parsed.error.issues[0]?.message ?? "Unknown validation issue"}`
      );
    }

    return parsed.data;
  }

  async saveProject(project: ProjectState): Promise<ProjectState> {
    const nextState: ProjectState = projectStateSchema.parse({
      ...project,
      updatedAt: new Date().toISOString(),
    });

    const { error } = await this.client.rpc("save_frameforge_project", {
      p_project: nextState,
    });

    if (error) {
      throw new Error(`Supabase failed to save project: ${error.message}`);
    }

    return nextState;
  }

  async getCharacter(id: string): Promise<CharacterProfile | null> {
    const { data, error } = await this.client
      .from("characters")
      .select("*")
      .eq("project_id", DEFAULT_PROJECT_ID)
      .eq("id", id)
      .maybeSingle<CharacterRow>();

    if (error) {
      throw new Error(
        `Supabase failed to load character "${id}": ${error.message}`
      );
    }

    return data ? mapCharacterRow(data) : null;
  }

  async upsertCharacter(
    character: CharacterProfile
  ): Promise<CharacterProfile> {
    const now = new Date().toISOString();
    const updatedCharacter: CharacterProfile = {
      ...character,
      updatedAt: now,
    };

    const { data: existingProject, error: projLookupError } = await this.client
      .from("projects")
      .select("id")
      .eq("id", DEFAULT_PROJECT_ID)
      .maybeSingle<{ id: string }>();

    if (projLookupError) {
      throw new Error(
        `Supabase failed to verify parent project: ${projLookupError.message}`
      );
    }

    if (!existingProject) {
      const empty = createEmptyProjectState();
      await this.saveProject({
        ...empty,
        characters: [updatedCharacter],
      });
      return updatedCharacter;
    }

    const { error: upsertError } = await this.client.from("characters").upsert(
      {
        project_id: DEFAULT_PROJECT_ID,
        id: updatedCharacter.id,
        name: updatedCharacter.name,
        screenplay_identity_json: updatedCharacter.screenplayIdentity,
        visual_identity_json: updatedCharacter.visualIdentity,
        reconciliation_json: updatedCharacter.reconciliation ?? null,
        reference_image_id: updatedCharacter.referenceImageId ?? null,
        reference_image_url: updatedCharacter.referenceImageUrl ?? null,
        status: updatedCharacter.status,
        created_at: updatedCharacter.createdAt,
        updated_at: updatedCharacter.updatedAt,
      },
      { onConflict: "project_id,id" }
    );

    if (upsertError) {
      throw new Error(
        `Supabase failed to upsert character "${updatedCharacter.id}": ${upsertError.message}`
      );
    }

    await this.client
      .from("projects")
      .update({ updated_at: now })
      .eq("id", DEFAULT_PROJECT_ID);

    return updatedCharacter;
  }

  async saveImage(params: {
    buffer: Buffer;
    mimeType: AllowedImageMimeType;
    originalName: string;
  }): Promise<StoredImageRecord> {
    const id = crypto.randomUUID();
    const ext = getExtensionForMime(params.mimeType);
    const storagePath = `projects/${DEFAULT_PROJECT_ID}/${id}.${ext}`;
    const createdAt = new Date().toISOString();

    const { error: uploadError } = await this.client.storage
      .from(this.bucket)
      .upload(storagePath, params.buffer, {
        contentType: params.mimeType,
        upsert: false,
      });

    if (uploadError) {
      throw new Error(
        `Supabase Storage failed to upload image: ${uploadError.message}`
      );
    }

    const { data: projectRow } = await this.client
      .from("projects")
      .select("id")
      .eq("id", DEFAULT_PROJECT_ID)
      .maybeSingle<{ id: string }>();

    const { error: dbError } = await this.client.from("image_assets").insert({
      id,
      project_id: projectRow ? DEFAULT_PROJECT_ID : null,
      bucket_id: this.bucket,
      storage_path: storagePath,
      mime_type: params.mimeType,
      size_bytes: params.buffer.length,
      original_name: params.originalName,
      created_at: createdAt,
    });

    if (dbError) {
      await this.client.storage
        .from(this.bucket)
        .remove([storagePath])
        .catch(() => {});
      throw new Error(
        `Supabase failed to record image metadata: ${dbError.message}`
      );
    }

    return {
      id,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.length,
      originalName: params.originalName,
      createdAt,
    };
  }

  async readImage(
    rawId: string
  ): Promise<{ buffer: Buffer; meta: StoredImageRecord } | null> {
    const id = sanitizeImageId(rawId);
    if (!id) return null;

    const { data: assetRow, error: metaError } = await this.client
      .from("image_assets")
      .select("*")
      .eq("id", id)
      .maybeSingle<ImageAssetRow>();

    if (metaError || !assetRow) {
      return null;
    }

    const { data: blob, error: downloadError } = await this.client.storage
      .from(assetRow.bucket_id)
      .download(assetRow.storage_path);

    if (downloadError || !blob) {
      return null;
    }

    const arrayBuffer = await blob.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuffer),
      meta: {
        id: assetRow.id,
        mimeType: assetRow.mime_type,
        sizeBytes: Number(assetRow.size_bytes),
        originalName: assetRow.original_name,
        createdAt: new Date(assetRow.created_at).toISOString(),
      },
    };
  }

  async deleteImage(rawId: string): Promise<boolean> {
    const id = sanitizeImageId(rawId);
    if (!id) return false;

    const { data: assetRow, error: metaError } = await this.client
      .from("image_assets")
      .select("id, bucket_id, storage_path")
      .eq("id", id)
      .maybeSingle<Pick<ImageAssetRow, "id" | "bucket_id" | "storage_path">>();

    if (metaError || !assetRow) {
      return false;
    }

    // Delete metadata row first; DB trigger prevent_referenced_image_delete
    // rejects deletion with SQLSTATE 23001 if still referenced by history/profiles.
    const { error: deleteMetaError } = await this.client
      .from("image_assets")
      .delete()
      .eq("id", id);

    if (deleteMetaError) {
      return false;
    }

    await this.client.storage
      .from(assetRow.bucket_id)
      .remove([assetRow.storage_path])
      .catch(() => {});

    return true;
  }
}
