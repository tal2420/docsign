"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

const Document = dynamic(
  () => import("react-pdf").then((mod) => {
    mod.pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${mod.pdfjs.version}/build/pdf.worker.min.mjs`;
    return { default: mod.Document };
  }),
  { ssr: false }
);

const Page = dynamic(
  () => import("react-pdf").then((mod) => ({ default: mod.Page })),
  { ssr: false }
);

interface PdfViewerProps {
  fileUrl: string;
  width: number;
  onLoadSuccess?: (numPages: number) => void;
  pageNumber: number;
  children?: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}

export default function PdfViewer({
  fileUrl,
  width,
  onLoadSuccess,
  pageNumber,
  children,
  onClick,
}: PdfViewerProps) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative" style={{ width: width, maxWidth: "100%" }}>
      <Document
        file={fileUrl}
        onLoadSuccess={({ numPages }) => {
          setLoaded(true);
          onLoadSuccess?.(numPages);
        }}
        loading={
          <div className="flex items-center justify-center h-96">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        }
      >
        <Page pageNumber={pageNumber} width={width} renderTextLayer={false} renderAnnotationLayer={false} />
      </Document>
      {loaded && (
        <div className="absolute inset-0" style={{ zIndex: 10 }} onClick={onClick}>
          {children}
        </div>
      )}
    </div>
  );
}
