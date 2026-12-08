import { NextResponse } from "next/server";
import { storyboardPatchSchema } from "@/lib/schemas";
import { projectStorage } from "@/lib/storage/project-store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sceneId: string }> }
) {
  const { sceneId } = await params;
  const project = await projectStorage.getProject();
  const storyboard = project.storyboards[sceneId];

  if (!storyboard) {
    return NextResponse.json(
      { error: `Storyboard for "${sceneId}" not found.`, code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  return NextResponse.json({ storyboard }, { status: 200 });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ sceneId: string }> }
) {
  const { sceneId } = await params;
  const project = await projectStorage.getProject();
  const existing = project.storyboards[sceneId];

  if (!existing) {
    return NextResponse.json(
      { error: `Storyboard for "${sceneId}" not found.`, code: "NOT_FOUND" },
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

  const parsed = storyboardPatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid storyboard patch payload.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  const patch = parsed.data;
  let nextShots = existing.shots;

  if (patch.shot) {
    const editedShot = {
      ...patch.shot,
      sceneId: existing.sceneId,
      userEdited: true,
    };
    const exists = existing.shots.some((s) => s.id === editedShot.id);
    if (!exists) {
      return NextResponse.json(
        { error: `Shot "${editedShot.id}" not found.`, code: "NOT_FOUND" },
        { status: 404 }
      );
    }
    nextShots = existing.shots.map((s) =>
      s.id === editedShot.id ? editedShot : s
    );
  }

  const updated = {
    ...existing,
    sceneTitle: patch.sceneTitle ?? existing.sceneTitle,
    sceneOverview: patch.sceneOverview ?? existing.sceneOverview,
    shots: nextShots,
    status: "edited" as const,
    updatedAt: new Date().toISOString(),
  };

  await projectStorage.saveProject({
    ...project,
    storyboards: {
      ...project.storyboards,
      [sceneId]: updated,
    },
  });

  return NextResponse.json({ storyboard: updated }, { status: 200 });
}
