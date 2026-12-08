import { NextResponse } from "next/server";
import { characterPatchSchema } from "@/lib/schemas";
import {
  deleteImageIfUnreferenced,
  projectStorage,
} from "@/lib/storage/project-store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const [character, storage] = await Promise.all([
    projectStorage.getCharacter(id),
    projectStorage.getStorageInfo(),
  ]);

  if (!character) {
    return NextResponse.json(
      { error: `Character "${id}" not found.`, code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  return NextResponse.json({ character, storage }, { status: 200 });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const existing = await projectStorage.getCharacter(id);
  if (!existing) {
    return NextResponse.json(
      { error: `Character "${id}" not found.`, code: "NOT_FOUND" },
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

  const parsed = characterPatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid character update payload.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  const patch = parsed.data;

  // Clean up previous stored image if replaced or removed and not referenced in audit history
  if (
    patch.referenceImageId === null &&
    existing.referenceImageId
  ) {
    await deleteImageIfUnreferenced(existing.referenceImageId, {
      ignoreCharacterId: existing.id,
    });
  } else if (
    typeof patch.referenceImageId === "string" &&
    existing.referenceImageId &&
    patch.referenceImageId !== existing.referenceImageId
  ) {
    await deleteImageIfUnreferenced(existing.referenceImageId, {
      ignoreCharacterId: existing.id,
    });
  }

  const updated = await projectStorage.upsertCharacter({
    ...existing,
    screenplayIdentity: patch.screenplayIdentity
      ? {
          ...existing.screenplayIdentity,
          ...patch.screenplayIdentity,
        }
      : existing.screenplayIdentity,
    visualIdentity: patch.visualIdentity
      ? {
          ...existing.visualIdentity,
          ...patch.visualIdentity,
        }
      : existing.visualIdentity,
    referenceImageId:
      patch.referenceImageId === null
        ? undefined
        : patch.referenceImageId ?? existing.referenceImageId,
    referenceImageUrl:
      patch.referenceImageUrl === null
        ? undefined
        : patch.referenceImageUrl ?? existing.referenceImageUrl,
    status: patch.status ?? existing.status,
    updatedAt: new Date().toISOString(),
  });

  return NextResponse.json({ character: updated }, { status: 200 });
}
