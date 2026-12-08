import { NextResponse } from "next/server";
import { environmentPatchSchema } from "@/lib/schemas";
import {
  deleteImageIfUnreferenced,
  projectStorage,
} from "@/lib/storage/project-store";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = await projectStorage.getProject();
  const existing = project.environments.find((e) => e.id === id);

  if (!existing) {
    return NextResponse.json(
      { error: `Environment "${id}" not found.`, code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = environmentPatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Invalid environment update payload.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  const patch = parsed.data;
  if (patch.referenceImageId === null && existing.referenceImageId) {
    await deleteImageIfUnreferenced(existing.referenceImageId, {
      ignoreEnvironmentId: existing.id,
    });
  } else if (
    typeof patch.referenceImageId === "string" &&
    existing.referenceImageId &&
    patch.referenceImageId !== existing.referenceImageId
  ) {
    await deleteImageIfUnreferenced(existing.referenceImageId, {
      ignoreEnvironmentId: existing.id,
    });
  }

  const updated = {
    ...existing,
    ...patch,
    referenceImageId:
      patch.referenceImageId === null
        ? undefined
        : patch.referenceImageId ?? existing.referenceImageId,
    referenceImageUrl:
      patch.referenceImageUrl === null
        ? undefined
        : patch.referenceImageUrl ?? existing.referenceImageUrl,
    updatedAt: new Date().toISOString(),
  };

  await projectStorage.saveProject({
    ...project,
    environments: project.environments.map((e) => (e.id === id ? updated : e)),
  });

  return NextResponse.json({ environment: updated }, { status: 200 });
}
