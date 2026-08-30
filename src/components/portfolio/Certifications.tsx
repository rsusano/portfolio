import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  Award,
  ExternalLink,
  FileText,
  ChevronDown,
  ChevronUp,
  Maximize2,
  X,
  Download,
} from "lucide-react";
import { SectionHeader } from "./About";
import { itemText, useSection } from "@/hooks/use-site-content";
import { normalizeExternalUrl } from "@/lib/projects-api";

export function Certifications() {
  const section = useSection("certifications");
  // Filter out draft items if published property is set to false
  const items = section.items.filter((item) => {
    const published = item.published;
    if (published === false || published === "false") return false;
    return true;
  });

  if (!items || items.length === 0) return null;

  return (
    <section id="certifications" className="relative py-14">
      <SectionHeader {...section.heading!} />

      <div className="mt-8 space-y-4">
        {items.map((item, index) => (
          <CertificationCard key={index} item={item} index={index} />
        ))}
      </div>
    </section>
  );
}

function CertificationCard({
  item,
  index,
}: {
  item: Record<string, string | string[]>;
  index: number;
}) {
  const [showDesc, setShowDesc] = useState(false);
  const [coverStatus, setCoverStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const title = itemText(item, "title");
  const provider = itemText(item, "provider");
  const issueDate = itemText(item, "issueDate");
  const description = itemText(item, "description");
  const credentialUrl = normalizeExternalUrl(itemText(item, "credentialUrl"));
  const fileUrl = itemText(item, "fileUrl");

  const rawShowCover = item.showCoverImage;
  const showCover =
    rawShowCover === undefined ||
    rawShowCover === true ||
    rawShowCover === "true" ||
    rawShowCover === "1";

  const isPdfFile = Boolean(fileUrl && /\.pdf(\?.*)?$/i.test(fileUrl));

  // Check if fileUrl looks like an image URL or Supabase storage upload
  const hasPotentialImage = Boolean(
    fileUrl &&
      !isPdfFile &&
      (/\.(jpg|jpeg|png|webp|svg|gif|avif)(\?.*)?$/i.test(fileUrl) ||
        fileUrl.includes("storage") ||
        fileUrl.includes("portfolio") ||
        fileUrl.startsWith("data:image/") ||
        fileUrl.startsWith("blob:")),
  );

  useEffect(() => {
    if (!hasPotentialImage || !fileUrl) {
      setCoverStatus("error");
      return;
    }
    setCoverStatus("loading");
    const img = new Image();
    img.src = fileUrl;
    img.onload = () => setCoverStatus("loaded");
    img.onerror = () => setCoverStatus("error");
  }, [fileUrl, hasPotentialImage]);

  // Handle escape key and body scroll lock for fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFullscreen]);

  const showCoverBanner = showCover && hasPotentialImage && coverStatus === "loaded";
  const isImageReady = hasPotentialImage && coverStatus === "loaded";

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ delay: index * 0.05 }}
        className="group overflow-hidden rounded-2xl border border-border bg-card/40 backdrop-blur-sm transition-all hover:border-lime/40 hover:bg-card/60"
      >
        {/* Big Cover Image Preview — Clickable for Fullscreen */}
        {showCoverBanner && (
          <div
            onClick={() => setIsFullscreen(true)}
            role="button"
            tabIndex={0}
            aria-label={`Open ${title || "certificate"} in fullscreen`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setIsFullscreen(true);
              }
            }}
            className="group/cover relative w-full cursor-zoom-in overflow-hidden border-b border-border/80 bg-background/50 p-2 sm:p-4 select-none"
          >
            <img
              src={fileUrl}
              alt={title || "Certificate"}
              className="mx-auto max-h-[500px] w-full rounded-lg object-contain transition-transform duration-500 group-hover/cover:scale-[1.01]"
            />
            {/* Hover fullscreen pill badge */}
            <div className="pointer-events-none absolute bottom-4 right-4 flex items-center gap-1.5 rounded-lg border border-border/80 bg-background/95 px-3 py-1.5 font-mono text-xs text-foreground shadow-lg backdrop-blur-md opacity-0 transition-opacity duration-200 group-hover/cover:opacity-100">
              <Maximize2 className="h-3.5 w-3.5 text-lime" />
              <span>Click to enlarge</span>
            </div>
          </div>
        )}

        <div className="p-5 md:p-6">
          <div className="flex items-start gap-4 md:gap-5">
            {/* Certificate document/badge icon or thumbnail (shown when top cover banner is not active) */}
            {!showCoverBanner && (
              <div
                onClick={() => {
                  if (isImageReady) {
                    setIsFullscreen(true);
                  }
                }}
                role={isImageReady ? "button" : undefined}
                tabIndex={isImageReady ? 0 : undefined}
                aria-label={isImageReady ? `Open ${title || "certificate"} in fullscreen` : undefined}
                className={`relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/80 bg-secondary/80 shadow-inner md:h-16 md:w-16 ${
                  isImageReady ? "cursor-zoom-in hover:border-lime/60" : ""
                }`}
              >
                {isImageReady ? (
                  <img
                    src={fileUrl}
                    alt={title || "Certificate"}
                    className="h-full w-full object-cover object-top transition-transform group-hover:scale-105"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-lime">
                    <Award className="h-7 w-7 transition-transform group-hover:scale-110" />
                    <span className="mt-0.5 font-mono text-[8px] font-semibold uppercase tracking-widest text-muted-foreground">
                      {isPdfFile ? "PDF" : "CERT"}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Certificate details */}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-medium text-foreground transition-colors group-hover:text-lime md:text-lg">
                  {title || "Untitled certification"}
                </h3>
              </div>

              <div className="mt-1 space-y-0.5 font-mono text-xs text-muted-foreground md:text-[13px]">
                {provider && (
                  <p>
                    <span className="text-foreground/70">Provider:</span> {provider}
                  </p>
                )}
                {issueDate && (
                  <p>
                    <span className="text-foreground/70">Issued:</span> {issueDate}
                  </p>
                )}
              </div>

              {/* Links & toggle actions */}
              <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                {description ? (
                  <button
                    type="button"
                    onClick={() => setShowDesc(!showDesc)}
                    className="inline-flex items-center gap-1 font-mono font-medium text-lime transition-colors hover:underline"
                  >
                    {showDesc ? (
                      <>
                        Hide description <ChevronUp className="h-3 w-3" />
                      </>
                    ) : (
                      <>
                        Show description <ChevronDown className="h-3 w-3" />
                      </>
                    )}
                  </button>
                ) : null}

                {credentialUrl ? (
                  <a
                    href={credentialUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 font-mono text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-lime"
                  >
                    View certification link
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}

                {fileUrl && (hasPotentialImage || isPdfFile) ? (
                  isPdfFile ? (
                    <a
                      href={fileUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-lime hover:text-lime"
                    >
                      <FileText className="h-3 w-3 text-lime" />
                      Open PDF Document
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsFullscreen(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-lime hover:text-lime cursor-pointer"
                    >
                      <Maximize2 className="h-3 w-3 text-lime" />
                      View Full Certificate
                    </button>
                  )
                ) : null}
              </div>

              {/* Collapsible description */}
              <AnimatePresence>
                {showDesc && description && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3.5 rounded-xl border border-border/60 bg-background/50 p-3.5 text-xs md:text-[13px] leading-relaxed text-muted-foreground">
                      <p className="whitespace-pre-line">{description}</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Fullscreen Certificate Lightbox Modal (rendered directly to body via portal) */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {isFullscreen && fileUrl && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-[9999] flex flex-col items-center justify-between bg-black/95 p-4 sm:p-6 backdrop-blur-md select-none"
                onClick={() => setIsFullscreen(false)}
              >
                {/* Top Bar / Controls */}
                <div
                  className="flex w-full max-w-6xl items-center justify-between gap-4 py-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-semibold text-white sm:text-lg">
                      {title || "Certificate"}
                    </h3>
                    <p className="font-mono text-xs text-muted-foreground">
                      {provider && <span>{provider}</span>}
                      {provider && issueDate && <span> · </span>}
                      {issueDate && <span>{issueDate}</span>}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {credentialUrl && (
                      <a
                        href={credentialUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-mono text-xs text-white hover:bg-white/20 transition-colors"
                      >
                        <span>Verification link</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <a
                      href={fileUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      download
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-mono text-xs text-white hover:bg-white/20 transition-colors"
                      title="Open original file in new tab"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Original</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setIsFullscreen(false)}
                      className="grid h-9 w-9 place-items-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/30 transition-colors cursor-pointer"
                      aria-label="Close fullscreen"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {/* Main Centered Certificate Image */}
                <div
                  className="flex flex-1 w-full items-center justify-center overflow-hidden py-3"
                  onClick={() => setIsFullscreen(false)}
                >
                  <motion.img
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    src={fileUrl}
                    alt={title || "Certificate"}
                    onClick={(e) => e.stopPropagation()}
                    className="max-h-[80vh] max-w-[94vw] w-auto h-auto rounded-xl border border-white/10 object-contain shadow-2xl"
                  />
                </div>

                {/* Bottom Caption / Esc hint */}
                <div
                  className="py-1 font-mono text-xs text-white/50 text-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  Click anywhere outside or press <kbd className="rounded border border-white/20 px-1.5 py-0.5 text-[10px] text-white/80">ESC</kbd> to close
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
