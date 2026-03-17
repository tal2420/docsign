import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { v4 as uuid } from "uuid";
import { UPLOADS_DIR } from "@/lib/paths";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  const invitation = await prisma.invitation.findUnique({
    where: { token },
    include: {
      document: {
        include: { fields: true, invitations: true },
      },
    },
  });

  if (!invitation) {
    return NextResponse.json({ error: "Invalid or expired link" }, { status: 404 });
  }

  return NextResponse.json({
    invitation,
    document: invitation.document,
    fields: invitation.document.fields.filter((f) => f.assignedEmail === invitation.email),
    allFieldsSigned: invitation.document.fields.every((f) => f.signedAt !== null),
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  const invitation = await prisma.invitation.findUnique({
    where: { token },
    include: { document: { include: { fields: true } } },
  });

  if (!invitation) {
    return NextResponse.json({ error: "Invalid or expired link" }, { status: 404 });
  }

  if (invitation.status === "signed") {
    return NextResponse.json({ error: "Already signed" }, { status: 400 });
  }

  const { signatures } = await req.json();
  // signatures: Array<{ fieldId: string, imageData: string (base64 PNG) }>

  const signaturesDir = path.join(UPLOADS_DIR, "signatures");
  await mkdir(signaturesDir, { recursive: true });

  for (const sig of signatures) {
    const field = invitation.document.fields.find(
      (f) => f.id === sig.fieldId && f.assignedEmail === invitation.email
    );
    if (!field) continue;

    // Save signature image
    const imgFileName = `${uuid()}.png`;
    const imgPath = path.join(signaturesDir, imgFileName);
    const base64Data = sig.imageData.replace(/^data:image\/png;base64,/, "");
    await writeFile(imgPath, Buffer.from(base64Data, "base64"));

    await prisma.signatureField.update({
      where: { id: field.id },
      data: {
        signedAt: new Date(),
        signatureImagePath: `signatures/${imgFileName}`,
      },
    });
  }

  // Update invitation
  await prisma.invitation.update({
    where: { id: invitation.id },
    data: { status: "signed", signedAt: new Date() },
  });

  await logAudit(
    invitation.documentId,
    "document_signed",
    invitation.email,
    req.headers.get("x-forwarded-for") || undefined,
    { fieldsCount: signatures.length }
  );

  // Check if all fields are signed
  const updatedFields = await prisma.signatureField.findMany({
    where: { documentId: invitation.documentId },
  });

  const allSigned = updatedFields.every((f) => f.signedAt !== null);
  if (allSigned) {
    await prisma.document.update({
      where: { id: invitation.documentId },
      data: { status: "completed" },
    });

    await logAudit(
      invitation.documentId,
      "document_completed",
      invitation.email,
      req.headers.get("x-forwarded-for") || undefined
    );
  }

  return NextResponse.json({ success: true, allSigned });
}
