import { NextResponse } from "next/server";
import { projectStorage } from "@/lib/storage/project-store";

export async function GET() {
  const [project, storage] = await Promise.all([
    projectStorage.getProject(),
    projectStorage.getStorageInfo(),
  ]);

  return NextResponse.json(
    { characters: project.characters, storage },
    { status: 200 }
  );
}
