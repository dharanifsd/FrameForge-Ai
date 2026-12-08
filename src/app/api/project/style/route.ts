import { NextResponse } from "next/server";
import { projectVisualStyleSchema } from "@/lib/schemas";
import { projectStorage } from "@/lib/storage/project-store";

export async function PATCH(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = projectVisualStyleSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid visual style payload.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  const project = await projectStorage.getProject();
  const saved = await projectStorage.saveProject({
    ...project,
    visualStyle: parsed.data,
  });

  return NextResponse.json({ visualStyle: saved.visualStyle }, { status: 200 });
}
