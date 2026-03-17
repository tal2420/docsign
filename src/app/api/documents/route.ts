import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { v4 as uuid } from "uuid";
import { UPLOADS_DIR } from "@/lib/paths";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const documents = await prisma.document.findMany({
    where: { ownerId: session.user.id },
    include: {
      fields: true,
      invitations: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(documents);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const title = formData.get("title") as string | null;

  if (!file || !title) {
    return NextResponse.json({ error: "File and title are required" }, { status: 400 });
  }

  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json({ error: "Only PDF files are allowed" }, { status: 400 });
  }

  await mkdir(UPLOADS_DIR, { recursive: true });

  const fileName = `${uuid()}.pdf`;
  const filePath = path.join(UPLOADS_DIR, fileName);
  const bytes = await file.arrayBuffer();
  await writeFile(filePath, Buffer.from(bytes));

  // Verify the user exists (session may be stale after DB reset)
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) {
    return NextResponse.json({ error: "Session expired. Please log out and register again." }, { status: 401 });
  }

  const document = await prisma.document.create({
    data: {
      title,
      fileName: file.name,
      filePath: fileName,
      ownerId: session.user.id,
    },
  });

  await logAudit(document.id, "document_uploaded", session.user.email!, req.headers.get("x-forwarded-for") || undefined);

  return NextResponse.json(document, { status: 201 });
}
