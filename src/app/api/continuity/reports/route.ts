import { NextResponse } from "next/server";
import { projectStorage } from "@/lib/storage/project-store";

export async function GET() {
  const project = await projectStorage.getProject();
  return NextResponse.json(
    { reports: project.continuityReports },
    { status: 200 }
  );
}
