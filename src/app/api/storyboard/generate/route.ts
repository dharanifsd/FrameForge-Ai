import { NextResponse } from "next/server";
import {
  generateSceneStoryboardWithGemini,
  GeminiServiceError,
} from "@/lib/gemini";
import { generateStoryboardRequestSchema } from "@/lib/schemas";
import { projectStorage } from "@/lib/storage/project-store";
import {
  assignServerShotIds,
  extractSceneScriptExcerpt,
  findEnvironmentForScene,
  formatSceneHeading,
  getSceneCharacters,
  makeSceneId,
} from "@/lib/storyboard";
import type {
  AnalyzeErrorResponse,
  GenerateStoryboardSuccessResponse,
  StoryboardScene,
} from "@/types/film";

function jsonError(
  body: AnalyzeErrorResponse,
  status: number
): NextResponse<AnalyzeErrorResponse> {
  return NextResponse.json(body, { status });
}

function parseSceneNumber(sceneId: string): number | null {
  const match = /^scene-(\d+)$/i.exec(sceneId.trim());
  if (!match) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError(
      { error: "Invalid JSON request body.", code: "INVALID_JSON" },
      400
    );
  }

  const parsed = generateStoryboardRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid request payload.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  const { sceneId, confirmOverwrite } = parsed.data;
  const project = await projectStorage.getProject();

  if (!project.analysis || project.analysis.scenes.length === 0) {
    return jsonError(
      {
        error:
          "No analyzed screenplay found. Analyze a screenplay before generating a storyboard.",
        code: "NOT_FOUND",
      },
      404
    );
  }

  const sceneNumber = parseSceneNumber(sceneId);
  const scene =
    (sceneNumber
      ? project.analysis.scenes.find((s) => s.scene_number === sceneNumber)
      : undefined) ??
    project.analysis.scenes.find(
      (s) => makeSceneId(s.scene_number) === sceneId
    );

  if (!scene) {
    return jsonError(
      {
        error: `Scene "${sceneId}" was not found in the active screenplay.`,
        code: "NOT_FOUND",
      },
      404
    );
  }

  const canonicalSceneId = makeSceneId(scene.scene_number);
  const existingStoryboard = project.storyboards[canonicalSceneId];

  if (existingStoryboard && existingStoryboard.shots.length > 0 && !confirmOverwrite) {
    const hasEdits = existingStoryboard.shots.some((s) => s.userEdited);
    return jsonError(
      {
        error: hasEdits
          ? "This scene has manual shot edits. Confirm overwrite before regenerating the storyboard."
          : "A storyboard already exists for this scene. Confirm overwrite to regenerate.",
        code: "CONFIRM_OVERWRITE",
      },
      409
    );
  }

  const environment = findEnvironmentForScene(scene, project.environments);
  const sceneCharacters = getSceneCharacters(scene, project.characters);
  const sceneScriptExcerpt = extractSceneScriptExcerpt(
    project.screenplay,
    scene.scene_number,
    project.analysis.scenes.length
  );
  const sceneHeading = formatSceneHeading(scene);

  let environmentImage:
    | { base64: string; mimeType: "image/jpeg" | "image/png" | "image/webp" }
    | undefined;

  if (environment.referenceImageId) {
    const storedEnvImg = await projectStorage.readImage(
      environment.referenceImageId
    );
    if (storedEnvImg) {
      environmentImage = {
        base64: storedEnvImg.buffer.toString("base64"),
        mimeType: storedEnvImg.meta.mimeType,
      };
    }
  }

  try {
    const generated = await generateSceneStoryboardWithGemini({
      filmTitle: project.analysis.title,
      scene,
      sceneHeading,
      sceneScriptExcerpt,
      characters: sceneCharacters,
      environment,
      visualStyle: project.visualStyle,
      environmentImage,
    });

    const now = new Date().toISOString();
    const serverShots = assignServerShotIds({
      sceneId: canonicalSceneId,
      rawShots: generated.shots,
    });

    const storyboard: StoryboardScene = {
      id: existingStoryboard?.id ?? `sb-${canonicalSceneId}`,
      projectId: parsed.data.projectId ?? project.id,
      sceneId: canonicalSceneId,
      sceneNumber: scene.scene_number,
      sceneTitle: generated.sceneTitle || sceneHeading,
      sceneOverview: generated.sceneOverview,
      environmentId: environment.id,
      shots: serverShots,
      status: "generated",
      model: generated.model,
      createdAt: existingStoryboard?.createdAt ?? now,
      updatedAt: now,
    };

    const nextEnvironments = project.environments.some(
      (e) => e.id === environment.id
    )
      ? project.environments
      : [...project.environments, environment];

    await projectStorage.saveProject({
      ...project,
      environments: nextEnvironments,
      storyboards: {
        ...project.storyboards,
        [canonicalSceneId]: storyboard,
      },
    });

    const payload: GenerateStoryboardSuccessResponse = {
      storyboard,
      model: generated.model,
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      return jsonError(
        {
          error: error.message,
          code: error.code,
          details: error.details,
        },
        error.statusCode
      );
    }

    return jsonError(
      {
        error:
          "An unexpected server error occurred while generating the storyboard.",
        code: "AI_SERVICE_ERROR",
      },
      500
    );
  }
}
