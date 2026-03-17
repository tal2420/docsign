import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const document = await prisma.document.findFirst({
    where: { id, ownerId: session.user.id },
  });

  if (!document) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { fields } = await req.json();

  // Delete existing unsigned fields and recreate
  await prisma.signatureField.deleteMany({
    where: { documentId: id, signedAt: null },
  });

  const created = await Promise.all(
    fields.map((f: { page: number; x: number; y: number; width: number; height: number; assignedEmail: string }) =>
      prisma.signatureField.create({
        data: {
          documentId: id,
          page: f.page,
          x: f.x,
          y: f.y,
          width: f.width,
          height: f.height,
          assignedEmail: f.assignedEmail,
        },
      })
    )
  );

  await logAudit(id, "fields_updated", session.user.email!, req.headers.get("x-forwarded-for") || undefined, {
    fieldCount: created.length,
  });

  return NextResponse.json(created);
}
