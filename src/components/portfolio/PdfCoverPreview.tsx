import { useEffect, useRef, useState } from "react";
import { FileText, Loader2 } from "lucide-react";

type PdfCoverPreviewProps = {
  url: string;
  alt?: string;
  className?: string;
  onReady?: () => void;
  onError?: () => void;
};

let workerConfigured = false;

async function ensurePdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (!workerConfigured) {
    // Vite resolves the worker file URL for the browser
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    workerConfigured = true;
  }
  return pdfjs;
}

/** Renders the first page of a PDF as a canvas cover — no PNG/JPG upload needed. */
export function PdfCoverPreview({
  url,
  alt = "PDF certificate",
  className = "",
  onReady,
  onError,
}: PdfCoverPreviewProps) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  onReadyRef.current = onReady;
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setDataUrl(null);

    (async () => {
      try {
        const pdfjs = await ensurePdfJs();

        // Fetch bytes ourselves so public Supabase PDFs render reliably
        // (pdf.js direct URL mode often fails CORS / range requests).
        const res = await fetch(url, { mode: "cors", credentials: "omit" });
        if (!res.ok) throw new Error(`PDF fetch failed: ${res.status}`);
        const data = new Uint8Array(await res.arrayBuffer());

        const loadingTask = pdfjs.getDocument({ data });
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(1);

        const targetWidth = 720;
        const unscaled = page.getViewport({ scale: 1 });
        const scale = targetWidth / unscaled.width;
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas unsupported");

        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        const next = canvas.toDataURL("image/jpeg", 0.88);
        if (cancelled) return;
        setDataUrl(next);
        setStatus("ready");
        onReadyRef.current?.();
      } catch {
        if (cancelled) return;
        setStatus("error");
        onErrorRef.current?.();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [url]);

  if (status === "loading") {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-secondary/70 text-muted-foreground ${className}`}
        aria-label={`Loading ${alt}`}
      >
        <Loader2 className="h-7 w-7 animate-spin text-lime" />
        <span className="font-mono text-[10px] uppercase tracking-widest">Rendering PDF…</span>
      </div>
    );
  }

  if (status === "error" || !dataUrl) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-secondary/70 text-lime ${className}`}
        aria-label={alt}
      >
        <FileText className="h-10 w-10" />
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          PDF Certificate
        </span>
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={alt}
      className={`h-full w-full object-cover object-top ${className}`}
      draggable={false}
    />
  );
}
