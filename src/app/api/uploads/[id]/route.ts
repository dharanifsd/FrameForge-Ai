import { NextResponse } from "next/server";
import {
  deleteImageIfUnreferenced,
  projectStorage,
} from "@/lib/storage/project-store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const record = await projectStorage.readImage(id);
  if (!record) {
    return NextResponse.json(
      { error: "Reference image not found.", code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  return new Response(new Uint8Array(record.buffer), {
    status: 200,
    headers: {
      "Content-Type": record.meta.mimeType,
      "Content-Length": String(record.buffer.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = await projectStorage.getProject();
  const matchingCharacters = project.characters.filter(
    (c) => c.referenceImageId === id
  );
  if (matchingCharacters.length > 0) {
    await projectStorage.saveProject({
      ...project,
      characters: project.characters.map((c) =>
        c.referenceImageId === id
          ? {
              ...c,
              referenceImageId: undefined,
              referenceImageUrl: undefined,
              updatedAt: new Date().toISOString(),
            }
          : c
      ),
    });
  }

  const deleted = await deleteImageIfUnreferenced(id);

  return NextResponse.json({ deleted, imageId: id }, { status: 200 });
}
