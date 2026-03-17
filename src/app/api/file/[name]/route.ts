import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { UPLOADS_DIR } from "@/lib/paths";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const { name } = await params;

  // Only allow safe filenames
  if (name.includes("..") || name.includes("/") || name.includes("\\")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Check in uploads root first, then signatures subfolder
  let filePath = path.join(UPLOADS_DIR, name);
  let resolved = path.resolve(filePath);

  try {
    const file = await readFile(resolved);
    const ext = path.extname(name).toLowerCase();
    const contentType =
      ext === ".pdf" ? "application/pdf" :
      ext === ".png" ? "image/png" :
      "application/octet-stream";
    return new NextResponse(file, {
      headers: { "Content-Type": contentType },
    });
  } catch {
    // Try signatures subfolder
    filePath = path.join(UPLOADS_DIR, "signatures", name);
    resolved = path.resolve(filePath);
    try {
      const file = await readFile(resolved);
      return new NextResponse(file, {
        headers: { "Content-Type": "image/png" },
      });
    } catch {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  }
}
