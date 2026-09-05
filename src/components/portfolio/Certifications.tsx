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
  const items = section.items.filter((item) => {
    const published = item.published;
    if (published === false || published === "false") return false;
    return true;
  });

  if (!items || items.length === 0) return null;

  return (
    <section id="certifications" className="relative py-14">
      <SectionHeader {...section.heading!} />

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, index) => (
          <CertificationCard key={index} item={item} index={index} />
        ))}
      </div>
    </section>
  );
}

function isPdfUrl(url: string) {
  return /\.pdf(\?.*)?$/i.test(url) || url.toLowerCase().includes("application/pdf");
}

function isImageUrl(url: string) {
  if (!url || isPdfUrl(url)) return false;
  return (
    /\.(jpg|jpeg|png|webp|svg|gif|avif)(\?.*)?$/i.test(url) ||
    url.includes("storage") ||
    url.includes("portfolio") ||
    url.startsWith("data:image/") ||
    url.startsWith("blob:")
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
  const [imageReady, setImageReady] = useState(false);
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
  const coverUrl = itemText(item, "coverUrl");

  const rawShowCover = item.showCoverImage;
  const showCover =
    rawShowCover === undefined ||
    rawShowCover === true ||
    rawShowCover === "true" ||
    rawShowCover === "1";

  const isPdfFile = Boolean(fileUrl && isPdfUrl(fileUrl));
  // Prefer dedicated cover image; otherwise use the document if it's an image.
  const previewImageSrc = coverUrl || (fileUrl && isImageUrl(fileUrl) ? fileUrl : "");
  const hasPreviewImage = Boolean(previewImageSrc);
  const showPdfCover = Boolean(showCover && isPdfFile && !hasPreviewImage && fileUrl);
  const showImageCover = Boolean(showCover && hasPreviewImage && imageReady);
  const showCoverArea = showImageCover || showPdfCover;

  useEffect(() => {
    if (!previewImageSrc) {
      setImageReady(false);
      return;
    }
    setImageReady(false);
    const img = new Image();
    img.src = previewImageSrc;
    img.onload = () => setImageReady(true);
    img.onerror = () => setImageReady(false);
  }, [previewImageSrc]);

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

  const openPreview = () => {
    if (fileUrl || previewImageSrc) setIsFullscreen(true);
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ delay: index * 0.04 }}
        className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card text-left transition-all hover:-translate-y-0.5 hover:border-lime/60"
      >
        {/* Cover — same aspect ratio language as Work cards */}
        {showCoverArea ? (
          <div
            onClick={openPreview}
            role="button"
            tabIndex={0}
            aria-label={`Open ${title || "certificate"} preview`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openPreview();
              }
            }}
            className="group/cover relative aspect-[16/10] cursor-zoom-in overflow-hidden bg-background select-none"
          >
            {showImageCover ? (
              <img
                src={previewImageSrc}
                alt={title || "Certificate"}
                className="h-full w-full object-cover object-top transition-transform duration-500 group-hover/cover:scale-105"
              />
            ) : (
              <>
                {/* PDF first-page preview */}
                <iframe
                  src={`${fileUrl}#toolbar=0&navpanes=0&scrollbar=0&view=FitH&page=1`}
                  title={title || "PDF certificate preview"}
                  className="pointer-events-none absolute inset-0 h-[140%] w-full border-0 bg-white origin-top scale-[1] translate-y-0"
                  loading="lazy"
                />
                {/* Soft fallback if browser can't paint the PDF iframe */}
                <div className="pointer-events-none absolute inset-0 -z-10 flex flex-col items-center justify-center gap-2 bg-secondary/80 text-lime">
                  <FileText className="h-10 w-10" />
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    PDF Certificate
                  </span>
                </div>
              </>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover/cover:opacity-100" />
            <span className="absolute bottom-3 left-3 translate-y-2 rounded-full border border-lime/40 bg-ink/80 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-lime opacity-0 backdrop-blur-sm transition-all duration-300 group-hover/cover:translate-y-0 group-hover/cover:opacity-100">
              {isPdfFile ? "View PDF ↗" : "Click to enlarge ↗"}
            </span>
          </div>
        ) : (
          <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-secondary/60">
            <div className="flex flex-col items-center justify-center text-lime">
              <Award className="h-10 w-10 transition-transform group-hover:scale-110" />
              <span className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                {isPdfFile ? "PDF" : "CERT"}
              </span>
            </div>
          </div>
        )}

        <div className="flex flex-1 flex-col gap-2 p-4">
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            ./{String(index + 1).padStart(2, "0")}
            {provider ? ` · ${provider}` : ""}
          </span>

          <h3 className="text-base font-medium leading-snug transition-colors group-hover:text-lime">
            {title || "Untitled certification"}
          </h3>

          {issueDate ? (
            <p className="font-mono text-[12px] text-muted-foreground">Issued: {issueDate}</p>
          ) : null}

          <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-2 text-xs">
            {description ? (
              <button
                type="button"
                onClick={() => setShowDesc(!showDesc)}
                className="inline-flex items-center gap-1 font-mono font-medium text-lime transition-colors hover:underline"
              >
                {showDesc ? (
                  <>
                    Hide <ChevronUp className="h-3 w-3" />
                  </>
                ) : (
                  <>
                    Description <ChevronDown className="h-3 w-3" />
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
                Verify
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}

            {fileUrl ? (
              isPdfFile ? (
                <button
                  type="button"
                  onClick={openPreview}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-lime hover:text-lime cursor-pointer"
                >
                  <FileText className="h-3 w-3 text-lime" />
                  Open PDF
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openPreview}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-lime hover:text-lime cursor-pointer"
                >
                  <Maximize2 className="h-3 w-3 text-lime" />
                  Enlarge
                </button>
              )
            ) : null}
          </div>

          <AnimatePresence>
            {showDesc && description && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="mt-1 rounded-lg border border-border/60 bg-background/50 p-3 text-[12px] leading-relaxed text-muted-foreground">
                  <p className="whitespace-pre-line">{description}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {isFullscreen && (fileUrl || previewImageSrc) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-[9999] flex flex-col items-center justify-between bg-black/95 p-4 sm:p-6 backdrop-blur-md select-none"
                onClick={() => setIsFullscreen(false)}
              >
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
                    {(fileUrl || previewImageSrc) && (
                      <a
                        href={fileUrl || previewImageSrc}
                        target="_blank"
                        rel="noreferrer noopener"
                        download
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-mono text-xs text-white hover:bg-white/20 transition-colors"
                        title="Open original file in new tab"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Original</span>
                      </a>
                    )}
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

                <div
                  className="flex flex-1 w-full items-center justify-center overflow-hidden py-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isPdfFile && fileUrl ? (
                    <iframe
                      src={`${fileUrl}#toolbar=1&navpanes=0&view=FitH`}
                      title={title || "PDF certificate"}
                      className="h-[80vh] w-full max-w-5xl rounded-xl border border-white/10 bg-white shadow-2xl"
                    />
                  ) : (
                    <motion.img
                      initial={{ scale: 0.95, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.95, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      src={previewImageSrc || fileUrl}
                      alt={title || "Certificate"}
                      className="max-h-[80vh] max-w-[94vw] w-auto h-auto rounded-xl border border-white/10 object-contain shadow-2xl"
                    />
                  )}
                </div>

                <div
                  className="py-1 font-mono text-xs text-white/50 text-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  Click outside or press{" "}
                  <kbd className="rounded border border-white/20 px-1.5 py-0.5 text-[10px] text-white/80">
                    ESC
                  </kbd>{" "}
                  to close
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
