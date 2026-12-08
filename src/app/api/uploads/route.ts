import { NextResponse } from "next/server";
import {
  deleteImageIfUnreferenced,
  projectStorage,
  validateImageUpload,
} from "@/lib/storage/project-store";
import type {
  AnalyzeErrorResponse,
  UploadImageSuccessResponse,
} from "@/types/film";

function uploadError(
  error: string,
  status: number,
  code: AnalyzeErrorResponse["code"] = "UPLOAD_ERROR"
) {
  return NextResponse.json<AnalyzeErrorResponse>({ error, code }, { status });
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return uploadError(
      "Request must be multipart/form-data containing an image file.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File)) {
    return uploadError(
      "No image file was provided under field 'file'.",
      400,
      "VALIDATION_ERROR"
    );
  }

  const arrayBuffer = await fileEntry.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const validation = validateImageUpload(buffer, fileEntry.type);
  if (!validation.valid) {
    return uploadError(validation.error, 400, "VALIDATION_ERROR");
  }

  const meta = await projectStorage.saveImage({
    buffer,
    mimeType: validation.mimeType,
    originalName: fileEntry.name || "reference-image",
  });

  const imageUrl = `/api/uploads/${meta.id}`;
  const characterIdEntry = formData.get("characterId");
  const environmentIdEntry = formData.get("environmentId");

  if (typeof characterIdEntry === "string" && characterIdEntry.trim()) {
    const existingCharacter = await projectStorage.getCharacter(
      characterIdEntry.trim()
    );
    if (existingCharacter) {
      if (existingCharacter.referenceImageId) {
        await deleteImageIfUnreferenced(existingCharacter.referenceImageId, {
          ignoreCharacterId: existingCharacter.id,
        });
      }
      await projectStorage.upsertCharacter({
        ...existingCharacter,
        referenceImageId: meta.id,
        referenceImageUrl: imageUrl,
        updatedAt: new Date().toISOString(),
      });
    }
  } else if (
    typeof environmentIdEntry === "string" &&
    environmentIdEntry.trim()
  ) {
    const project = await projectStorage.getProject();
    const targetId = environmentIdEntry.trim();
    const env = project.environments.find((e) => e.id === targetId);
    if (env) {
      if (env.referenceImageId) {
        await deleteImageIfUnreferenced(env.referenceImageId, {
          ignoreEnvironmentId: env.id,
        });
      }
      const nextEnvironments = project.environments.map((e) =>
        e.id === targetId
          ? {
              ...e,
              referenceImageId: meta.id,
              referenceImageUrl: imageUrl,
              updatedAt: new Date().toISOString(),
            }
          : e
      );
      await projectStorage.saveProject({
        ...project,
        environments: nextEnvironments,
      });
    }
  }

  const payload: UploadImageSuccessResponse = {
    imageId: meta.id,
    imageUrl,
    mimeType: meta.mimeType,
    sizeBytes: meta.sizeBytes,
  };

  return NextResponse.json(payload, { status: 201 });
}
