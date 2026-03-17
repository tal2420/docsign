import { prisma } from "./prisma";

export async function logAudit(
  documentId: string,
  action: string,
  actorEmail: string,
  ipAddress?: string,
  metadata?: Record<string, unknown>
) {
  await prisma.auditLog.create({
    data: {
      documentId,
      action,
      actorEmail,
      ipAddress: ipAddress || null,
      metadata: metadata ? JSON.stringify(metadata) : null,
    },
  });
}
