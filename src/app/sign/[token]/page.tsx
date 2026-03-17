"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, useRef, useCallback } from "react";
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

interface SignData {
  invitation: {
    id: string;
    email: string;
    status: string;
  };
  document: {
    id: string;
    title: string;
    filePath: string;
    status: string;
  };
  fields: Field[];
}

export default function SignPage() {
  const params = useParams();
  const [data, setData] = useState<SignData | null>(null);
  const [error, setError] = useState("");
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeField, setActiveField] = useState<Field | null>(null);
  const [signatures, setSignatures] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [pageWidth, setPageWidth] = useState(700);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDrawing = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  const fetchData = useCallback(async () => {
    const res = await fetch(`/api/sign/${params.token}`);
    if (!res.ok) {
      setError("This signing link is invalid or has expired.");
      return;
    }
    const d = await res.json();
    setData(d);
    if (d.invitation.status === "signed") {
      setDone(true);
    }
  }, [params.token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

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

  function getCanvasCoords(clientX: number, clientY: number) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  function setupCtx(ctx: CanvasRenderingContext2D) {
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111";
  }

  function startDrawing(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    isDrawing.current = true;
    lastPoint.current = getCanvasCoords(e.clientX, e.clientY);
    const ctx = canvas.getContext("2d")!;
    setupCtx(ctx);
    ctx.beginPath();
    ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
  }

  function draw(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!isDrawing.current || !lastPoint.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const pt = getCanvasCoords(e.clientX, e.clientY);
    // Quadratic curve through midpoint for smoothness
    const mid = {
      x: (lastPoint.current.x + pt.x) / 2,
      y: (lastPoint.current.y + pt.y) / 2,
    };
    ctx.quadraticCurveTo(lastPoint.current.x, lastPoint.current.y, mid.x, mid.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mid.x, mid.y);
    lastPoint.current = pt;
  }

  function stopDrawing() {
    isDrawing.current = false;
    lastPoint.current = null;
  }

  function startDrawingTouch(e: React.TouchEvent<HTMLCanvasElement>) {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    isDrawing.current = true;
    const touch = e.touches[0];
    lastPoint.current = getCanvasCoords(touch.clientX, touch.clientY);
    const ctx = canvas.getContext("2d")!;
    setupCtx(ctx);
    ctx.beginPath();
    ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
  }

  function drawTouch(e: React.TouchEvent<HTMLCanvasElement>) {
    e.preventDefault();
    if (!isDrawing.current || !lastPoint.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const touch = e.touches[0];
    const pt = getCanvasCoords(touch.clientX, touch.clientY);
    const mid = {
      x: (lastPoint.current.x + pt.x) / 2,
      y: (lastPoint.current.y + pt.y) / 2,
    };
    ctx.quadraticCurveTo(lastPoint.current.x, lastPoint.current.y, mid.x, mid.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mid.x, mid.y);
    lastPoint.current = pt;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function confirmSignature() {
    if (!activeField || !canvasRef.current) return;
    const imageData = canvasRef.current.toDataURL("image/png");
    setSignatures({ ...signatures, [activeField.id]: imageData });
    setActiveField(null);
  }

  async function submitSignatures() {
    if (!data) return;
    const unsignedFields = data.fields.filter(
      (f) => !f.signedAt && !signatures[f.id]
    );
    if (unsignedFields.length > 0) {
      alert("Please sign all fields before submitting.");
      return;
    }

    setSubmitting(true);
    const sigArray = Object.entries(signatures).map(([fieldId, imageData]) => ({
      fieldId,
      imageData,
    }));

    const res = await fetch(`/api/sign/${params.token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ signatures: sigArray }),
    });

    if (res.ok) {
      setDone(true);
    } else {
      const d = await res.json();
      alert(d.error || "Failed to submit signatures");
    }
    setSubmitting(false);
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">DocSign</h1>
          <p className="text-red-600">{error}</p>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-bold text-blue-600 mb-4">DocSign</h1>
          <div className="bg-green-50 border border-green-200 rounded-xl p-8">
            <div className="text-4xl mb-4">&#10003;</div>
            <h2 className="text-xl font-semibold text-green-800 mb-2">
              Signature Submitted!
            </h2>
            <p className="text-green-700">
              Thank you for signing &ldquo;{data?.document.title}&rdquo;. All
              parties will be notified when the document is complete.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const pageFields = data.fields.filter((f) => f.page === currentPage);
  const allFieldsSigned = data.fields.every(
    (f) => f.signedAt || signatures[f.id]
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-blue-600">DocSign</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500">
              Signing as: <strong>{data.invitation.email}</strong>
            </span>
            {allFieldsSigned && (
              <button
                onClick={submitSignatures}
                disabled={submitting}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit Signatures"}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 text-sm text-blue-800">
          Click on the highlighted signature fields below to draw your signature.
          Sign all fields, then click &ldquo;Submit Signatures&rdquo;.
        </div>

        <div className="flex items-center justify-center gap-4 mb-4">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            className="px-3 py-1 bg-white border rounded hover:bg-gray-50 disabled:opacity-50 text-sm"
          >
            Previous
          </button>
          <span className="text-sm text-gray-600">
            Page {currentPage} of {numPages}
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
            disabled={currentPage >= numPages}
            className="px-3 py-1 bg-white border rounded hover:bg-gray-50 disabled:opacity-50 text-sm"
          >
            Next
          </button>
        </div>

        <div className="flex justify-center" ref={containerRef}>
          <div className="relative bg-white shadow rounded-lg overflow-hidden">
            <PdfViewer
              fileUrl={`/api/file/${data.document.filePath}`}
              pageNumber={currentPage}
              width={pageWidth}
              onLoadSuccess={(n) => setNumPages(n)}
            >
              {/* Signature field overlays */}
              {pageFields.map((f) => {
                const isSigned = f.signedAt || signatures[f.id];
                return (
                  <div
                    key={f.id}
                    className={`absolute border-2 rounded cursor-pointer transition-all ${
                      isSigned
                        ? "border-green-500 bg-green-50/50"
                        : "border-blue-500 bg-blue-50/50 border-dashed hover:bg-blue-100/70 animate-pulse"
                    }`}
                    style={{
                      left: `${f.x}%`,
                      top: `${f.y}%`,
                      width: `${f.width}%`,
                      height: `${f.height}%`,
                    }}
                    onClick={() => !isSigned && setActiveField(f)}
                  >
                    {signatures[f.id] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={signatures[f.id]}
                        alt="Signature"
                        className="w-full h-full object-contain"
                      />
                    ) : f.signedAt ? (
                      <span className="text-xs text-green-600 flex items-center justify-center h-full">
                        Signed
                      </span>
                    ) : (
                      <span className="text-xs text-blue-500 flex items-center justify-center h-full">
                        Click to sign
                      </span>
                    )}
                  </div>
                );
              })}
            </PdfViewer>
          </div>
        </div>
      </main>

      {/* Signature drawing modal */}
      {activeField && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-lg">
            <h3 className="text-lg font-semibold mb-2">
              Draw Your Signature
            </h3>
            <p className="text-sm text-gray-500 mb-4">
              Use your mouse or finger to draw your signature below.
            </p>
            <div className="border-2 border-gray-300 rounded-lg mb-4 bg-white">
              <canvas
                ref={canvasRef}
                width={920}
                height={320}
                className="w-full cursor-crosshair touch-none"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawingTouch}
                onTouchMove={drawTouch}
                onTouchEnd={stopDrawing}
              />
            </div>
            <div className="flex justify-between">
              <button
                onClick={clearCanvas}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm"
              >
                Clear
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveField(null)}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmSignature}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
                >
                  Apply Signature
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
