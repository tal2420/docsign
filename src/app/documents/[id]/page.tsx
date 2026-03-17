"use client";

import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import PdfViewer from "@/components/PdfViewer";

interface Field {
  id: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  assignedEmail: string;
  signedAt: string | null;
  signatureImagePath: string | null;
}

interface Invitation {
  id: string;
  email: string;
  status: string;
  token: string;
  sentAt: string;
}

interface AuditEntry {
  id: string;
  action: string;
  actorEmail: string;
  ipAddress: string | null;
  metadata: string | null;
  createdAt: string;
}

interface DocDetail {
  id: string;
  title: string;
  fileName: string;
  filePath: string;
  status: string;
  createdAt: string;
  fields: Field[];
  invitations: Invitation[];
  auditLogs: AuditEntry[];
}

export default function DocumentDetailPage() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();
  const params = useParams();
  const [doc, setDoc] = useState<DocDetail | null>(null);
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<"overview" | "preview" | "audit">("overview");
  const [numPages, setNumPages] = useState(0);
  const [previewPage, setPreviewPage] = useState(1);
  const [pageWidth, setPageWidth] = useState(700);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchDoc = useCallback(async () => {
    const res = await fetch(`/api/documents/${params.id}`);
    if (res.ok) setDoc(await res.json());
  }, [params.id]);

  useEffect(() => {
    if (authStatus === "unauthenticated") router.replace("/login");
    if (authStatus === "authenticated") fetchDoc();
  }, [authStatus, router, fetchDoc]);

  useEffect(() => {
    function handleResize() {
      if (containerRef.current) {
        setPageWidth(Math.min(containerRef.current.offsetWidth - 32, 800));
      }
    }
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  async function handleSendInvitations() {
    setSending(true);
    const res = await fetch(`/api/documents/${params.id}/invite`, {
      method: "POST",
    });
    if (res.ok) {
      await fetchDoc();
    } else {
      const data = await res.json();
      alert(data.error || "Failed to send invitations");
    }
    setSending(false);
  }

  function handleExportPdf() {
    window.open(`/api/documents/${params.id}/signed-pdf`, "_blank");
  }

  if (!doc) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    draft: "bg-gray-100 text-gray-700",
    pending: "bg-yellow-100 text-yellow-700",
    completed: "bg-green-100 text-green-700",
  };

  const actionLabels: Record<string, string> = {
    document_uploaded: "Document uploaded",
    fields_updated: "Signature fields updated",
    invitation_sent: "Invitation sent",
    document_signed: "Document signed",
    document_completed: "All signatures collected",
  };

  const pageFields = doc.fields.filter((f) => f.page === previewPage);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/dashboard" className="text-2xl font-bold text-blue-600">
            DocSign
          </Link>
          <span className="text-sm text-gray-600">{session?.user?.email}</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8" ref={containerRef}>
        <Link
          href="/dashboard"
          className="text-sm text-blue-600 hover:underline mb-4 inline-block"
        >
          &larr; Back to Dashboard
        </Link>

        <div className="bg-white rounded-xl border p-6 mb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{doc.title}</h1>
              <p className="text-gray-500">{doc.fileName}</p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${
                statusColors[doc.status]
              }`}
            >
              {doc.status}
            </span>
          </div>

          <div className="flex gap-3 flex-wrap">
            <Link
              href={`/documents/${doc.id}/prepare`}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm"
            >
              Edit Signature Fields
            </Link>
            {doc.fields.length > 0 && doc.status !== "completed" && (
              <button
                onClick={handleSendInvitations}
                disabled={sending}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm disabled:opacity-50"
              >
                {sending ? "Sending..." : "Send Invitations"}
              </button>
            )}
            {doc.status === "completed" && (
              <button
                onClick={handleExportPdf}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"
              >
                Export Signed PDF
              </button>
            )}
          </div>
        </div>

        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setTab("overview")}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              tab === "overview"
                ? "bg-blue-100 text-blue-700"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setTab("preview")}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              tab === "preview"
                ? "bg-blue-100 text-blue-700"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Preview
          </button>
          <button
            onClick={() => setTab("audit")}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              tab === "audit"
                ? "bg-blue-100 text-blue-700"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            Audit Trail
          </button>
        </div>

        {tab === "overview" && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border p-4">
              <h3 className="font-semibold mb-3">Signature Fields</h3>
              {doc.fields.length === 0 ? (
                <p className="text-gray-500 text-sm">
                  No fields added yet.{" "}
                  <Link
                    href={`/documents/${doc.id}/prepare`}
                    className="text-blue-600 hover:underline"
                  >
                    Add fields
                  </Link>
                </p>
              ) : (
                <div className="space-y-2">
                  {doc.fields.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between py-2 border-b last:border-0"
                    >
                      <div>
                        <span className="text-sm font-medium">
                          {f.assignedEmail}
                        </span>
                        <span className="text-xs text-gray-500 ml-2">
                          Page {f.page}
                        </span>
                      </div>
                      {f.signedAt ? (
                        <span className="text-xs text-green-600 font-medium">
                          Signed
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">Pending</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border p-4">
              <h3 className="font-semibold mb-3">Invitations</h3>
              {doc.invitations.length === 0 ? (
                <p className="text-gray-500 text-sm">
                  No invitations sent yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {doc.invitations.map((inv) => {
                    const signLink = `${window.location.origin}/sign/${inv.token}`;
                    return (
                      <div
                        key={inv.id}
                        className="py-2 border-b last:border-0"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="text-sm font-medium">{inv.email}</span>
                            <span className="text-xs text-gray-500 ml-2">
                              Sent {new Date(inv.sentAt).toLocaleString()}
                            </span>
                          </div>
                          <span
                            className={`text-xs font-medium capitalize ${
                              inv.status === "signed"
                                ? "text-green-600"
                                : "text-yellow-600"
                            }`}
                          >
                            {inv.status}
                          </span>
                        </div>
                        {inv.status === "pending" && (
                          <div className="mt-1 flex items-center gap-2">
                            <input
                              readOnly
                              value={signLink}
                              className="flex-1 text-xs px-2 py-1 bg-gray-50 border rounded text-gray-500 truncate"
                              onClick={(e) => (e.target as HTMLInputElement).select()}
                            />
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(signLink);
                              }}
                              className="text-xs px-2 py-1 bg-blue-50 text-blue-600 rounded hover:bg-blue-100 whitespace-nowrap"
                            >
                              Copy
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "preview" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                  disabled={previewPage <= 1}
                  className="px-3 py-1 bg-white border rounded hover:bg-gray-50 disabled:opacity-50 text-sm"
                >
                  Previous
                </button>
                <span className="text-sm text-gray-600">
                  Page {previewPage} of {numPages}
                </span>
                <button
                  onClick={() => setPreviewPage((p) => Math.min(numPages, p + 1))}
                  disabled={previewPage >= numPages}
                  className="px-3 py-1 bg-white border rounded hover:bg-gray-50 disabled:opacity-50 text-sm"
                >
                  Next
                </button>
              </div>
              {doc.status === "completed" && (
                <button
                  onClick={handleExportPdf}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"
                >
                  Export Signed PDF
                </button>
              )}
            </div>

            <div className="flex justify-center">
              <div className="bg-white shadow rounded-lg overflow-hidden">
                <PdfViewer
                  fileUrl={`/api/file/${doc.filePath}`}
                  pageNumber={previewPage}
                  width={pageWidth}
                  onLoadSuccess={(n) => setNumPages(n)}
                >
                  {pageFields.map((f) => (
                    <div
                      key={f.id}
                      className={`absolute rounded ${
                        f.signedAt
                          ? "border-2 border-green-500"
                          : "border-2 border-dashed border-gray-400 bg-gray-50/50"
                      }`}
                      style={{
                        left: `${f.x}%`,
                        top: `${f.y}%`,
                        width: `${f.width}%`,
                        height: `${f.height}%`,
                      }}
                    >
                      {f.signatureImagePath ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/api/file/${f.signatureImagePath?.split("/").pop()}`}
                          alt={`Signature by ${f.assignedEmail}`}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-xs text-gray-400 flex items-center justify-center h-full">
                          {f.assignedEmail.split("@")[0]} (pending)
                        </span>
                      )}
                    </div>
                  ))}
                </PdfViewer>
              </div>
            </div>
          </div>
        )}

        {tab === "audit" && (
          <div className="bg-white rounded-xl border p-4">
            <h3 className="font-semibold mb-3">Audit Trail</h3>
            {doc.auditLogs.length === 0 ? (
              <p className="text-gray-500 text-sm">No activity yet.</p>
            ) : (
              <div className="space-y-3">
                {doc.auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-3 py-2 border-b last:border-0"
                  >
                    <div className="w-2 h-2 rounded-full bg-blue-500 mt-2 flex-shrink-0" />
                    <div>
                      <p className="text-sm">
                        <span className="font-medium">
                          {actionLabels[log.action] || log.action}
                        </span>
                        <span className="text-gray-500">
                          {" "}
                          by {log.actorEmail}
                        </span>
                      </p>
                      <p className="text-xs text-gray-400">
                        {new Date(log.createdAt).toLocaleString()}
                        {log.ipAddress && ` · IP: ${log.ipAddress}`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
