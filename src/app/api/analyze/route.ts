import { NextResponse } from "next/server";
import { buildCharactersFromScreenplay } from "@/lib/characters";
import { analyzeScreenplayWithGemini, GeminiServiceError } from "@/lib/gemini";
import { analyzeRequestSchema } from "@/lib/schemas";
import { projectStorage } from "@/lib/storage/project-store";
import {
  buildEnvironmentsFromScreenplay,
  extractSceneScriptExcerpt,
  makeSceneId,
  normalizeLocationKey,
} from "@/lib/storyboard";
import type {
  AnalysisSummaryStats,
  AnalyzeErrorResponse,
  AnalyzeSuccessResponse,
  StoryboardScene,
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
      {
        error: "Invalid JSON request body.",
        code: "INVALID_JSON",
      },
      400
    );
  }

  const parsedRequest = analyzeRequestSchema.safeParse(rawBody);
  if (!parsedRequest.success) {
    const firstIssue = parsedRequest.error.issues[0];
    return jsonError(
      {
        error: firstIssue?.message ?? "Invalid screenplay input.",
        code: "VALIDATION_ERROR",
      },
      400
    );
  }

  try {
    const { analysis, model } = await analyzeScreenplayWithGemini(
      parsedRequest.data.screenplay
    );

    const shotCount = analysis.scenes.reduce(
      (total, scene) => total + scene.shots.length,
      0
    );

    const stats: AnalysisSummaryStats = {
      characterCount: analysis.characters.length,
      locationCount: analysis.locations.length,
      sceneCount: analysis.scenes.length,
      shotCount,
    };

    const existingProject = await projectStorage.getProject();
    const characters = buildCharactersFromScreenplay(
      analysis,
      existingProject.characters
    );
    const environments = buildEnvironmentsFromScreenplay(
      analysis,
      existingProject.environments
    );

    const sameScreenplay =
      existingProject.screenplay.trim() === parsedRequest.data.screenplay.trim();
    const reconciledStoryboards: Record<string, StoryboardScene> = {};

    for (const scene of analysis.scenes) {
      const sId = makeSceneId(scene.scene_number);
      const existingSb = existingProject.storyboards[sId];
      if (!existingSb) continue;

      if (sameScreenplay) {
        reconciledStoryboards[sId] = existingSb;
        continue;
      }

      const prevScene = existingProject.analysis?.scenes.find(
        (prev) => prev.scene_number === scene.scene_number
      );
      if (
        prevScene &&
        normalizeLocationKey(prevScene.location) ===
          normalizeLocationKey(scene.location) &&
        prevScene.time.trim().toLowerCase() === scene.time.trim().toLowerCase()
      ) {
        const prevExcerpt = extractSceneScriptExcerpt(
          existingProject.screenplay,
          prevScene.scene_number,
          existingProject.analysis?.scenes.length ?? 1
        );
        const nextExcerpt = extractSceneScriptExcerpt(
          parsedRequest.data.screenplay,
          scene.scene_number,
          analysis.scenes.length
        );
        if (prevExcerpt === nextExcerpt) {
          reconciledStoryboards[sId] = existingSb;
        }
      }
    }

    await projectStorage.saveProject({
      ...existingProject,
      screenplay: parsedRequest.data.screenplay,
      analysis,
      stats,
      model,
      characters,
      environments,
      storyboards: reconciledStoryboards,
      updatedAt: new Date().toISOString(),
    });

    const payload: AnalyzeSuccessResponse = {
      analysis,
      stats,
      model,
      characters,
      environments,
      storyboards: reconciledStoryboards,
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
        error: "An unexpected server error occurred during screenplay analysis.",
        code: "AI_SERVICE_ERROR",
      },
      500
    );
  }
}
