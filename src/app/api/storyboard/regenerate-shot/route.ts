import { NextResponse } from "next/server";
import {
  GeminiServiceError,
  regenerateSingleShotWithGemini,
} from "@/lib/gemini";
import { regenerateShotRequestSchema } from "@/lib/schemas";
import { projectStorage } from "@/lib/storage/project-store";
import {
  extractSceneScriptExcerpt,
  findEnvironmentForScene,
  formatSceneHeading,
  getSceneCharacters,
} from "@/lib/storyboard";
import type {
  AnalyzeErrorResponse,
  RegenerateShotSuccessResponse,
  StoryboardShot,
} from "@/types/film";

function jsonError(
  body: AnalyzeErrorResponse,
  status: number
): NextResponse<AnalyzeErrorResponse> {
  return NextResponse.json(body, { status });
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

  const parsed = regenerateShotRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid request payload.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  const { sceneId, shotId, confirmOverwrite } = parsed.data;
  const project = await projectStorage.getProject();
  const existingStoryboard = project.storyboards[sceneId];

  if (!existingStoryboard || !project.analysis) {
    return jsonError(
      {
        error: `Storyboard for "${sceneId}" not found.`,
        code: "NOT_FOUND",
      },
      404
    );
  }

  const shotIndex = existingStoryboard.shots.findIndex((s) => s.id === shotId);
  if (shotIndex < 0) {
    return jsonError(
      { error: `Shot "${shotId}" not found in "${sceneId}".`, code: "NOT_FOUND" },
      404
    );
  }

  const scene = project.analysis.scenes.find(
    (s) => s.scene_number === existingStoryboard.sceneNumber
  );
  if (!scene) {
    return jsonError(
      {
        error: `Scene ${existingStoryboard.sceneNumber} not found in screenplay.`,
        code: "NOT_FOUND",
      },
      404
    );
  }

  const targetShot = existingStoryboard.shots[shotIndex];
  if (targetShot.userEdited && !confirmOverwrite) {
    return jsonError(
      {
        error:
          "This shot has manual edits. Confirm overwrite before regenerating it.",
        code: "CONFIRM_OVERWRITE",
      },
      409
    );
  }
  const previousShot =
    shotIndex > 0 ? existingStoryboard.shots[shotIndex - 1] : undefined;
  const nextShot =
    shotIndex < existingStoryboard.shots.length - 1
      ? existingStoryboard.shots[shotIndex + 1]
      : undefined;

  const environment = findEnvironmentForScene(scene, project.environments);
  const sceneCharacters = getSceneCharacters(scene, project.characters);
  const sceneScriptExcerpt = extractSceneScriptExcerpt(
    project.screenplay,
    scene.scene_number,
    project.analysis.scenes.length
  );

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
    const regenerated = await regenerateSingleShotWithGemini({
      filmTitle: project.analysis.title,
      scene,
      sceneHeading: formatSceneHeading(scene),
      sceneScriptExcerpt,
      characters: sceneCharacters,
      environment,
      visualStyle: project.visualStyle,
      targetShot,
      previousShot,
      nextShot,
      environmentImage,
    });

    const updatedShot: StoryboardShot = {
      ...regenerated.shot,
      id: targetShot.id,
      sceneId: existingStoryboard.sceneId,
      shotNumber: targetShot.shotNumber,
      userEdited: false,
    };

    const nextShots = existingStoryboard.shots.map((s) =>
      s.id === targetShot.id ? updatedShot : s
    );

    const updatedStoryboard = {
      ...existingStoryboard,
      shots: nextShots,
      model: regenerated.model,
      updatedAt: new Date().toISOString(),
    };

    await projectStorage.saveProject({
      ...project,
      storyboards: {
        ...project.storyboards,
        [sceneId]: updatedStoryboard,
      },
    });

    const payload: RegenerateShotSuccessResponse = {
      shot: updatedShot,
      storyboard: updatedStoryboard,
      model: regenerated.model,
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
        error: "An unexpected error occurred while regenerating the shot.",
        code: "AI_SERVICE_ERROR",
      },
      500
    );
  }
}
