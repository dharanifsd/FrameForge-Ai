import { NextResponse } from "next/server";
import { projectStateSchema } from "@/lib/schemas";
import { projectStorage } from "@/lib/storage/project-store";

export async function GET() {
  const [project, storage] = await Promise.all([
    projectStorage.getProject(),
    projectStorage.getStorageInfo(),
  ]);

  return NextResponse.json({ project, storage }, { status: 200 });
}

export async function PUT(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = projectStateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid project payload.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  const saved = await projectStorage.saveProject(parsed.data);
  const storage = await projectStorage.getStorageInfo();
  return NextResponse.json({ project: saved, storage }, { status: 200 });
}
