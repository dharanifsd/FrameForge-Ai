import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  analyzeContinuityWithGemini,
  GeminiServiceError,
} from "@/lib/gemini";
import {
  analyzeContinuityJsonRequestSchema,
  type AllowedImageMimeType,
} from "@/lib/schemas";
import {
  projectStorage,
  validateImageUpload,
} from "@/lib/storage/project-store";
import {
  findEnvironmentForScene,
  formatSceneHeading,
  makeSceneId,
} from "@/lib/storyboard";
import type {
  AnalyzeContinuitySuccessResponse,
  AnalyzeErrorResponse,
  ContinuityReportRecord,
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
  const contentType = request.headers.get("content-type") ?? "";

  let projectId: string | undefined;
  let characterId = "";
  let sceneId = "";
  let shotId = "";
  let generatedFrameImageId = "";
  let generatedFrameImageUrl = "";
  let generatedFrameBuffer: Buffer | null = null;
  let generatedFrameMimeType: AllowedImageMimeType | null = null;
  let explicitEnvImageId: string | undefined;
  let explicitEnvBuffer: Buffer | null = null;
  let explicitEnvMimeType: AllowedImageMimeType | null = null;

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return jsonError(
        { error: "Invalid multipart/form-data payload.", code: "VALIDATION_ERROR" },
        400
      );
    }

    const getField = (name: string): string => {
      const val = formData.get(name);
      return typeof val === "string" ? val.trim() : "";
    };

    projectId = getField("projectId") || undefined;
    characterId = getField("characterId");
    sceneId = getField("sceneId");
    shotId = getField("shotId");
    explicitEnvImageId = getField("environmentImageId") || undefined;

    if (!characterId || !sceneId || !shotId) {
      return jsonError(
        {
          error: "characterId, sceneId, and shotId are required.",
          code: "VALIDATION_ERROR",
        },
        400
      );
    }

    const frameEntry =
      formData.get("generatedFrame") ?? formData.get("file");
    if (frameEntry instanceof File) {
      const buf = Buffer.from(await frameEntry.arrayBuffer());
      const validation = validateImageUpload(buf, frameEntry.type);
      if (!validation.valid) {
        return jsonError(
          { error: validation.error, code: "VALIDATION_ERROR" },
          400
        );
      }
      const saved = await projectStorage.saveImage({
        buffer: buf,
        mimeType: validation.mimeType,
        originalName: frameEntry.name || "generated-frame",
      });
      generatedFrameImageId = saved.id;
      generatedFrameImageUrl = `/api/uploads/${saved.id}`;
      generatedFrameBuffer = buf;
      generatedFrameMimeType = validation.mimeType;
    } else {
      generatedFrameImageId = getField("generatedFrameImageId");
    }

    const envEntry = formData.get("environmentImage");
    if (envEntry instanceof File) {
      const buf = Buffer.from(await envEntry.arrayBuffer());
      const validation = validateImageUpload(buf, envEntry.type);
      if (!validation.valid) {
        return jsonError(
          { error: validation.error, code: "VALIDATION_ERROR" },
          400
        );
      }
      const savedEnv = await projectStorage.saveImage({
        buffer: buf,
        mimeType: validation.mimeType,
        originalName: envEntry.name || "environment-reference",
      });
      explicitEnvImageId = savedEnv.id;
      explicitEnvBuffer = buf;
      explicitEnvMimeType = validation.mimeType;
    }
  } else {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return jsonError(
        { error: "Invalid JSON request body.", code: "INVALID_JSON" },
        400
      );
    }

    const parsed = analyzeContinuityJsonRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonError(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid continuity request.",
          code: "VALIDATION_ERROR",
        },
        400
      );
    }

    projectId = parsed.data.projectId;
    characterId = parsed.data.characterId;
    sceneId = parsed.data.sceneId;
    shotId = parsed.data.shotId;
    generatedFrameImageId = parsed.data.generatedFrameImageId;
    explicitEnvImageId = parsed.data.environmentImageId;
  }

  // Load canonical project, character, scene, storyboard shot, and environment from trusted server state
  const project = await projectStorage.getProject();
  if (!project.analysis || project.analysis.scenes.length === 0) {
    return jsonError(
      {
        error:
          "No analyzed screenplay found. Analyze a screenplay before running Continuity Guardian.",
        code: "NOT_FOUND",
      },
      404
    );
  }

  const character = project.characters.find((c) => c.id === characterId);
  if (!character) {
    return jsonError(
      {
        error: `Character "${characterId}" was not found in the active project.`,
        code: "NOT_FOUND",
      },
      404
    );
  }

  const sceneNum = parseSceneNumber(sceneId);
  const scene =
    (sceneNum
      ? project.analysis.scenes.find((s) => s.scene_number === sceneNum)
      : undefined) ??
    project.analysis.scenes.find(
      (s) => makeSceneId(s.scene_number) === sceneId
    );

  if (!scene) {
    return jsonError(
      {
        error: `Scene "${sceneId}" was not found in the screenplay.`,
        code: "NOT_FOUND",
      },
      404
    );
  }

  const canonicalSceneId = makeSceneId(scene.scene_number);
  const storyboardScene = project.storyboards[canonicalSceneId];
  const shot = storyboardScene?.shots.find((s) => s.id === shotId);

  // Load generated frame image bytes
  if (!generatedFrameBuffer) {
    if (!generatedFrameImageId) {
      return jsonError(
        {
          error: "A generated frame image is required for continuity analysis.",
          code: "VALIDATION_ERROR",
        },
        400
      );
    }
    const storedFrame = await projectStorage.readImage(generatedFrameImageId);
    if (!storedFrame) {
      return jsonError(
        {
          error:
            "The uploaded generated frame could not be found in storage. Please re-upload it.",
          code: "NOT_FOUND",
        },
        404
      );
    }
    generatedFrameBuffer = storedFrame.buffer;
    generatedFrameMimeType = storedFrame.meta.mimeType;
    generatedFrameImageUrl = `/api/uploads/${storedFrame.meta.id}`;
  }

  if (!generatedFrameMimeType) {
    return jsonError(
      { error: "Unable to determine generated frame MIME type.", code: "UPLOAD_ERROR" },
      400
    );
  }

  // Load canonical character reference image if present
  let canonicalCharacterImage:
    | { base64: string; mimeType: AllowedImageMimeType }
    | undefined;
  if (character.referenceImageId) {
    const storedCharImg = await projectStorage.readImage(
      character.referenceImageId
    );
    if (storedCharImg) {
      canonicalCharacterImage = {
        base64: storedCharImg.buffer.toString("base64"),
        mimeType: storedCharImg.meta.mimeType,
      };
    }
  }

  // Load optional environment reference image
  const environment = findEnvironmentForScene(scene, project.environments);
  const targetEnvImageId = explicitEnvImageId ?? environment.referenceImageId;
  let environmentImage:
    | { base64: string; mimeType: AllowedImageMimeType }
    | undefined;
  let resolvedEnvImageUrl = environment.referenceImageUrl;

  if (explicitEnvBuffer && explicitEnvMimeType && explicitEnvImageId) {
    environmentImage = {
      base64: explicitEnvBuffer.toString("base64"),
      mimeType: explicitEnvMimeType,
    };
    resolvedEnvImageUrl = `/api/uploads/${explicitEnvImageId}`;
  } else if (targetEnvImageId) {
    const storedEnvImg = await projectStorage.readImage(targetEnvImageId);
    if (storedEnvImg) {
      environmentImage = {
        base64: storedEnvImg.buffer.toString("base64"),
        mimeType: storedEnvImg.meta.mimeType,
      };
      resolvedEnvImageUrl = `/api/uploads/${storedEnvImg.meta.id}`;
    }
  }

  try {
    const { analysis, model } = await analyzeContinuityWithGemini({
      filmTitle: project.analysis.title,
      character,
      scene,
      storyboardScene,
      shot,
      environment,
      visualStyle: project.visualStyle,
      generatedFrameImage: {
        base64: generatedFrameBuffer.toString("base64"),
        mimeType: generatedFrameMimeType,
      },
      canonicalCharacterImage,
      environmentImage,
    });

    const report: ContinuityReportRecord = {
      id: `continuity-${crypto.randomUUID()}`,
      projectId: projectId ?? project.id,
      projectName: project.analysis.title,
      characterId: character.id,
      characterName: character.name,
      sceneId: canonicalSceneId,
      sceneNumber: scene.scene_number,
      sceneTitle: storyboardScene?.sceneTitle ?? formatSceneHeading(scene),
      shotId: shot?.id ?? shotId,
      shotNumber: shot?.shotNumber ?? 1,
      canonicalReferenceImageId: character.referenceImageId,
      canonicalReferenceImageUrl: character.referenceImageUrl,
      environmentReferenceImageId: targetEnvImageId,
      environmentReferenceImageUrl: resolvedEnvImageUrl,
      generatedFrameImageId,
      generatedFrameImageUrl,
      analysis,
      model,
      createdAt: new Date().toISOString(),
    };

    // Append report to project history (never overwrite older reports)
    const nextReports = [report, ...project.continuityReports];

    await projectStorage.saveProject({
      ...project,
      continuityReports: nextReports,
    });

    const payload: AnalyzeContinuitySuccessResponse = {
      report,
      model,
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
          "An unexpected server error occurred during continuity analysis.",
        code: "AI_SERVICE_ERROR",
      },
      500
    );
  }
}
