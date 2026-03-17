import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { sendSigningInvitation } from "@/lib/email";
import { v4 as uuid } from "uuid";

export async function POST(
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
    include: { fields: true },
  });

  if (!document) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Get unique emails from signature fields
  const emails = [...new Set(document.fields.map((f) => f.assignedEmail))];

  if (emails.length === 0) {
    return NextResponse.json({ error: "No signature fields assigned. Add fields first." }, { status: 400 });
  }

  const invitations = [];
  const baseUrl = process.env.PUBLIC_URL || process.env.NEXTAUTH_URL || "http://localhost:3000";

  for (const email of emails) {
    // Check if already invited
    const existing = await prisma.invitation.findFirst({
      where: { documentId: id, email, status: "pending" },
    });

    if (existing) {
      // Re-send email for existing pending invitation
      const signingUrl = `${baseUrl}/sign/${existing.token}`;
      try {
        await sendSigningInvitation(email, document.title, signingUrl, session.user.name || "Someone");
      } catch (err) {
        console.error("Failed to resend invitation email:", err);
      }
      invitations.push(existing);
      continue;
    }

    const token = uuid();
    const invitation = await prisma.invitation.create({
      data: {
        documentId: id,
        email,
        token,
      },
    });

    const signingUrl = `${baseUrl}/sign/${token}`;
    try {
      await sendSigningInvitation(email, document.title, signingUrl, session.user.name || "Someone");
    } catch (err) {
      console.error("Failed to send invitation email:", err);
    }

    await logAudit(id, "invitation_sent", session.user.email!, req.headers.get("x-forwarded-for") || undefined, {
      inviteeEmail: email,
    });

    invitations.push(invitation);
  }

  // Update document status to pending
  await prisma.document.update({
    where: { id },
    data: { status: "pending" },
  });

  return NextResponse.json(invitations);
}
