import { NextResponse } from "next/server";
import { z } from "zod";
import {
  analyzeCharacterReferenceWithGemini,
  GeminiServiceError,
  reconcileCharacterIdentityWithGemini,
} from "@/lib/gemini";
import type { AllowedImageMimeType } from "@/lib/schemas";
import {
  projectStorage,
  validateImageUpload,
} from "@/lib/storage/project-store";
import type {
  AnalyzeErrorResponse,
  AnalyzeReferenceSuccessResponse,
  CharacterProfile,
  CharacterVisualIdentity,
} from "@/types/film";

const analyzeReferenceJsonSchema = z.object({
  characterId: z.string().trim().min(1, "characterId is required."),
  imageId: z.string().trim().min(1).optional(),
});

function jsonError(
  body: AnalyzeErrorResponse,
  status: number
): NextResponse<AnalyzeErrorResponse> {
  return NextResponse.json(body, { status });
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";

  let characterId = "";
  let imageId: string | undefined;
  let imageUrl: string | undefined;
  let imageBuffer: Buffer | null = null;
  let imageMimeType: AllowedImageMimeType | null = null;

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

    const rawCharId = formData.get("characterId");
    if (typeof rawCharId !== "string" || !rawCharId.trim()) {
      return jsonError(
        { error: "characterId is required.", code: "VALIDATION_ERROR" },
        400
      );
    }
    characterId = rawCharId.trim();

    const fileEntry = formData.get("image") ?? formData.get("file");
    if (fileEntry instanceof File) {
      const buffer = Buffer.from(await fileEntry.arrayBuffer());
      const validation = validateImageUpload(buffer, fileEntry.type);
      if (!validation.valid) {
        return jsonError(
          { error: validation.error, code: "VALIDATION_ERROR" },
          400
        );
      }
      const savedMeta = await projectStorage.saveImage({
        buffer,
        mimeType: validation.mimeType,
        originalName: fileEntry.name || "reference-image",
      });
      imageId = savedMeta.id;
      imageUrl = `/api/uploads/${savedMeta.id}`;
      imageBuffer = buffer;
      imageMimeType = validation.mimeType;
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

    const parsed = analyzeReferenceJsonSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonError(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid request parameters.",
          code: "VALIDATION_ERROR",
        },
        400
      );
    }

    characterId = parsed.data.characterId;
    imageId = parsed.data.imageId;
  }

  const existingCharacter = await projectStorage.getCharacter(characterId);
  if (!existingCharacter) {
    return jsonError(
      {
        error: `Character "${characterId}" was not found. Analyze a screenplay first.`,
        code: "NOT_FOUND",
      },
      404
    );
  }

  const targetImageId = imageId ?? existingCharacter.referenceImageId;
  if (!imageBuffer) {
    if (!targetImageId) {
      return jsonError(
        {
          error:
            "No reference image is attached to this character. Upload a JPEG, PNG, or WebP image first.",
          code: "VALIDATION_ERROR",
        },
        400
      );
    }

    const stored = await projectStorage.readImage(targetImageId);
    if (!stored) {
      return jsonError(
        {
          error:
            "The uploaded reference image could not be found in storage. Please re-upload it.",
          code: "NOT_FOUND",
        },
        404
      );
    }

    imageBuffer = stored.buffer;
    imageMimeType = stored.meta.mimeType;
    imageId = stored.meta.id;
    imageUrl = `/api/uploads/${stored.meta.id}`;
  }

  if (!imageMimeType) {
    return jsonError(
      { error: "Unable to determine reference image MIME type.", code: "UPLOAD_ERROR" },
      400
    );
  }

  try {
    const imageBase64 = imageBuffer.toString("base64");
    const { visualAnalysis, model } =
      await analyzeCharacterReferenceWithGemini({
        imageBase64,
        mimeType: imageMimeType,
      });

    const reconciliation = await reconcileCharacterIdentityWithGemini({
      characterName: existingCharacter.name,
      screenplayIdentity: existingCharacter.screenplayIdentity,
      visualAnalysis,
    });

    const nextVisualIdentity: CharacterVisualIdentity = {
      faceDescription: visualAnalysis.face_description,
      hairStyle: visualAnalysis.hair_style,
      hairColor: visualAnalysis.hair_color,
      eyeDescription: visualAnalysis.eye_description,
      skinAppearance: visualAnalysis.skin_appearance,
      clothing: visualAnalysis.clothing,
      accessories: visualAnalysis.accessories,
      bodySilhouette: visualAnalysis.body_silhouette,
      distinctiveFeatures: visualAnalysis.distinctive_features,
      overallDescription: visualAnalysis.overall_visual_description,
      confidenceNotes: visualAnalysis.confidence_notes,
    };

    if (
      existingCharacter.referenceImageId &&
      imageId &&
      existingCharacter.referenceImageId !== imageId
    ) {
      await projectStorage.deleteImage(existingCharacter.referenceImageId);
    }

    const updatedCharacter: CharacterProfile =
      await projectStorage.upsertCharacter({
        ...existingCharacter,
        referenceImageId: imageId ?? existingCharacter.referenceImageId,
        referenceImageUrl: imageUrl ?? existingCharacter.referenceImageUrl,
        visualIdentity: nextVisualIdentity,
        reconciliation,
        status: "analyzed",
        updatedAt: new Date().toISOString(),
      });

    const payload: AnalyzeReferenceSuccessResponse = {
      character: updatedCharacter,
      visualAnalysis,
      reconciliation,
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
          "An unexpected server error occurred during character reference analysis.",
        code: "AI_SERVICE_ERROR",
      },
      500
    );
  }
}
