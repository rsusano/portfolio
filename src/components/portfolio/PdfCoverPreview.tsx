import { useEffect, useRef, useState } from "react";
import { FileText, Loader2 } from "lucide-react";

type PdfCoverPreviewProps = {
  url: string;
  alt?: string;
  className?: string;
  onReady?: () => void;
  onError?: () => void;
};

let pdfJsReady: Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | null = null;

function isIOSDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /iPad|iPhone|iPod/i.test(ua) ||
    // iPadOS 13+ reports as Mac with touch
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/** Safari < 18 missing APIs that modern/legacy pdf.js still touch. */
function installPdfPolyfills() {
  const P = Promise as unknown as {
    withResolvers?: () => {
      promise: Promise<unknown>;
      resolve: (v: unknown) => void;
      reject: (e?: unknown) => void;
    };
    try?: <T>(fn: () => T | PromiseLike<T>) => Promise<T>;
  };

  if (typeof P.withResolvers !== "function") {
    P.withResolvers = function withResolvers() {
      let resolve!: (v: unknown) => void;
      let reject!: (e?: unknown) => void;
      const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };
  }

  if (typeof P.try !== "function") {
    P.try = function promiseTry<T>(fn: () => T | PromiseLike<T>) {
      return new Promise<T>((resolve) => resolve(fn()));
    };
  }
}

async function ensurePdfJs() {
  if (!pdfJsReady) {
    pdfJsReady = (async () => {
      installPdfPolyfills();
      // Legacy build = better Safari / iOS support than the modern bundle
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      // Same-origin public worker avoids iOS module-worker import failures
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return pdfjs;
    })();
  }
  return pdfJsReady;
}

function canvasToJpegDataUrl(canvas: HTMLCanvasElement, quality = 0.82): string {
  try {
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    // Some iOS builds throw on JPEG encode — fall back to PNG
    return canvas.toDataURL("image/png");
  }
}

/** Renders the first page of a PDF as a cover image — works on desktop + real iOS Safari. */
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

        const res = await fetch(url, { mode: "cors", credentials: "omit", cache: "force-cache" });
        if (!res.ok) throw new Error(`PDF fetch failed: ${res.status}`);
        const data = new Uint8Array(await res.arrayBuffer());

        const loadingTask = pdfjs.getDocument({
          data,
          // Safer defaults for mobile Safari
          useSystemFonts: true,
          isEvalSupported: false,
          disableFontFace: false,
        });
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(1);

        // Keep canvases small on iPhone — large canvases OOM / fail silently
        const ios = isIOSDevice();
        const targetWidth = ios ? 480 : 720;
        const unscaled = page.getViewport({ scale: 1 });
        let scale = targetWidth / unscaled.width;
        let viewport = page.getViewport({ scale });

        // Hard cap pixel count for iOS Safari (~4MP safety margin)
        const maxPixels = ios ? 2_500_000 : 8_000_000;
        if (viewport.width * viewport.height > maxPixels) {
          scale *= Math.sqrt(maxPixels / (viewport.width * viewport.height));
          viewport = page.getViewport({ scale });
        }

        const canvas = document.createElement("canvas");
        const width = Math.max(1, Math.floor(viewport.width));
        const height = Math.max(1, Math.floor(viewport.height));
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) throw new Error("Canvas unsupported");

        // White background so transparent PDFs don't look empty on dark theme
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);

        const renderTask = page.render({
          canvasContext: ctx,
          viewport,
          // pdfjs 4.x still accepts canvas; ignore if unused
          canvas,
        } as Parameters<typeof page.render>[0]);

        await renderTask.promise;

        const next = canvasToJpegDataUrl(canvas);
        // Detach large canvas ASAP for iOS memory
        canvas.width = 0;
        canvas.height = 0;

        if (cancelled) return;
        if (!next || next === "data:,") throw new Error("Empty canvas export");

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
      decoding="async"
    />
  );
}
