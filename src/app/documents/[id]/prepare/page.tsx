"use client";

import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import PdfViewer from "@/components/PdfViewer";

interface FieldData {
  id?: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  assignedEmail: string;
}

interface DocData {
  id: string;
  title: string;
  filePath: string;
  fields: FieldData[];
}

export default function PreparePage() {
  const { status: authStatus } = useSession();
  const router = useRouter();
  const params = useParams();
  const [doc, setDoc] = useState<DocData | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [fields, setFields] = useState<FieldData[]>([]);
  const [signerEmail, setSignerEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [pageWidth, setPageWidth] = useState(600);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchDoc = useCallback(async () => {
    const res = await fetch(`/api/documents/${params.id}`);
    if (res.ok) {
      const data = await res.json();
      setDoc(data);
      setFields(
        data.fields.map((f: FieldData) => ({
          page: f.page,
          x: f.x,
          y: f.y,
          width: f.width,
          height: f.height,
          assignedEmail: f.assignedEmail,
        }))
      );
    }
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

  function handlePageClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!signerEmail) {
      alert("Enter a signer email first");
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const fieldW = 20;
    const fieldH = 5;
    // Center the field on the click point, clamped to page bounds
    const x = Math.max(0, Math.min(100 - fieldW, rawX - fieldW / 2));
    const y = Math.max(0, Math.min(100 - fieldH, rawY - fieldH / 2));

    setFields([
      ...fields,
      {
        page: currentPage,
        x,
        y,
        width: fieldW,
        height: fieldH,
        assignedEmail: signerEmail,
      },
    ]);
  }

  function removeField(index: number) {
    setFields(fields.filter((_, i) => i !== index));
  }

  async function saveFields() {
    setSaving(true);
    const res = await fetch(`/api/documents/${params.id}/fields`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields }),
    });
    setSaving(false);
    if (res.ok) {
      router.push(`/documents/${params.id}`);
    }
  }

  const pageFields = fields.filter((f) => f.page === currentPage);

  // Assign stable colors per signer
  const signerEmails = [...new Set(fields.map((f) => f.assignedEmail))];
  const signerColors = [
    "border-blue-600 bg-blue-200",
    "border-green-600 bg-green-200",
    "border-purple-600 bg-purple-200",
    "border-orange-600 bg-orange-200",
    "border-pink-600 bg-pink-200",
  ];

  if (!doc) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-2xl font-bold text-blue-600">
              DocSign
            </Link>
            <span className="text-gray-400">/</span>
            <span className="text-gray-700 font-medium">{doc.title}</span>
            <span className="text-gray-400">/</span>
            <span className="text-gray-500">Prepare</span>
          </div>
          <button
            onClick={saveFields}
            disabled={saving}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save & Continue"}
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 flex gap-6">
        {/* Sidebar */}
        <div className="w-72 flex-shrink-0 space-y-4">
          <div className="bg-white rounded-xl border p-4">
            <h3 className="font-semibold mb-3">Add Signature Field</h3>
            <p className="text-xs text-gray-500 mb-2">
              Enter a signer&apos;s email, click on the PDF to place their field.
              Change the email to add fields for different signers.
            </p>
            <input
              type="email"
              placeholder="signer@example.com"
              value={signerEmail}
              onChange={(e) => setSignerEmail(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm mb-2"
            />
            {signerEmails.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {signerEmails.map((email, i) => (
                  <button
                    key={email}
                    onClick={() => setSignerEmail(email)}
                    className={`text-xs px-2 py-1 rounded-full border ${
                      signerEmail === email
                        ? "ring-2 ring-offset-1 ring-blue-400"
                        : ""
                    } ${signerColors[i % signerColors.length]}`}
                  >
                    {email.split("@")[0]}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border p-4">
            <h3 className="font-semibold mb-3">
              Fields ({fields.length})
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {fields.map((f, i) => (
                <div
                  key={i}
                  className={`flex items-center justify-between p-2 rounded text-xs border-l-4 ${
                    signerColors[signerEmails.indexOf(f.assignedEmail) % signerColors.length]
                  }`}
                >
                  <div>
                    <div className="font-medium truncate max-w-[140px]">
                      {f.assignedEmail}
                    </div>
                    <div className="text-gray-700">Page {f.page}</div>
                  </div>
                  <button
                    onClick={() => removeField(i)}
                    className="text-red-500 hover:text-red-700 ml-2"
                  >
                    &times;
                  </button>
                </div>
              ))}
              {fields.length === 0 && (
                <p className="text-gray-400 text-xs">No fields yet</p>
              )}
            </div>
          </div>

          {/* Page navigation */}
          <div className="bg-white rounded-xl border p-4">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="px-3 py-1 bg-gray-100 rounded hover:bg-gray-200 disabled:opacity-50 text-sm"
              >
                Prev
              </button>
              <span className="text-sm text-gray-600">
                {currentPage} / {numPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                disabled={currentPage >= numPages}
                className="px-3 py-1 bg-gray-100 rounded hover:bg-gray-200 disabled:opacity-50 text-sm"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* PDF Viewer */}
        <div className="flex-1" ref={containerRef}>
          <div
            className="relative cursor-crosshair bg-white shadow rounded-lg overflow-hidden"
          >
            <PdfViewer
              fileUrl={`/api/file/${doc.filePath}`}
              pageNumber={currentPage}
              width={pageWidth}
              onLoadSuccess={(n) => setNumPages(n)}
              onClick={handlePageClick}
            >
              {/* Signature field overlays */}
              {pageFields.map((f, i) => {
                const globalIndex = fields.indexOf(f);
                const color =
                  signerColors[
                    signerEmails.indexOf(f.assignedEmail) % signerColors.length
                  ];
                return (
                  <div
                    key={i}
                    className={`absolute border-2 border-dashed ${color} rounded flex items-center justify-center text-xs hover:brightness-95 transition-all`}
                    style={{
                      left: `${f.x}%`,
                      top: `${f.y}%`,
                      width: `${f.width}%`,
                      height: `${f.height}%`,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeField(globalIndex);
                    }}
                    title={`Click to remove — ${f.assignedEmail}`}
                  >
                    <span className="truncate px-1 text-gray-900 font-medium pointer-events-none">
                      {f.assignedEmail.split("@")[0]}
                    </span>
                  </div>
                );
              })}
            </PdfViewer>
          </div>
        </div>
      </div>
    </div>
  );
}
