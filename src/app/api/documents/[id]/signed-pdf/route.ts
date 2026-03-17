import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PDFDocument } from "pdf-lib";
import { readFile } from "fs/promises";
import path from "path";
import { UPLOADS_DIR } from "@/lib/paths";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const document = await prisma.document.findFirst({
    where: { id, ownerId: session.user.id },
    include: { fields: true },
  });

  if (!document) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Load original PDF
  const pdfPath = path.join(UPLOADS_DIR, document.filePath);
  const pdfBytes = await readFile(pdfPath);
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const pages = pdfDoc.getPages();

  // Embed each signature
  for (const field of document.fields) {
    if (!field.signatureImagePath) continue;

    const sigPath = path.join(UPLOADS_DIR, field.signatureImagePath);
    let sigBytes: Buffer;
    try {
      sigBytes = await readFile(sigPath);
    } catch {
      continue;
    }

    const sigImage = await pdfDoc.embedPng(sigBytes);
    const pageIndex = field.page - 1;
    if (pageIndex < 0 || pageIndex >= pages.length) continue;

    const page = pages[pageIndex];
    const { width: pageWidth, height: pageHeight } = page.getSize();

    // field.x/y are percentages from top-left
    // PDF coordinates are from bottom-left
    // Scale up the signature by 40% for better visibility
    const scale = 1.4;
    const baseW = (field.width / 100) * pageWidth;
    const baseH = (field.height / 100) * pageHeight;
    const w = baseW * scale;
    const h = baseH * scale;
    const x = ((field.x / 100) * pageWidth) - (w - baseW) / 2;
    const y = pageHeight - ((field.y / 100) * pageHeight) - baseH - (h - baseH) / 2;

    page.drawImage(sigImage, {
      x,
      y,
      width: w,
      height: h,
    });
  }

  const signedPdfBytes = await pdfDoc.save();

  const safeFileName = document.fileName.replace(/[^\x20-\x7E]/g, "_");
  return new NextResponse(Buffer.from(signedPdfBytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="signed-${safeFileName}"`,
    },
  });
}
