import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Award, ExternalLink, FileText, ChevronDown, ChevronUp } from "lucide-react";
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
    if (!hasPotentialImage || !showCover || !fileUrl) {
      setCoverStatus("error");
      return;
    }
    setCoverStatus("loading");
    const img = new Image();
    img.src = fileUrl;
    img.onload = () => setCoverStatus("loaded");
    img.onerror = () => setCoverStatus("error");
  }, [fileUrl, hasPotentialImage, showCover]);

  const showCoverBanner = showCover && hasPotentialImage && coverStatus === "loaded";

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ delay: index * 0.05 }}
      className="group overflow-hidden rounded-2xl border border-border bg-card/40 backdrop-blur-sm transition-all hover:border-lime/40 hover:bg-card/60"
    >
      {/* Big Cover Image Preview — ONLY displayed when the image loads cleanly without errors */}
      {showCoverBanner && (
        <div className="relative w-full overflow-hidden border-b border-border/80 bg-background/50 p-2 sm:p-4">
          <img
            src={fileUrl}
            alt={title || "Certificate"}
            className="mx-auto max-h-[500px] w-full rounded-lg object-contain transition-transform duration-500 group-hover:scale-[1.01]"
          />
        </div>
      )}

      <div className="p-5 md:p-6">
        <div className="flex items-start gap-4 md:gap-5">
          {/* Certificate document/badge icon or thumbnail (shown when top cover banner is not active) */}
          {!showCoverBanner && (
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/80 bg-secondary/80 shadow-inner md:h-16 md:w-16">
              {hasPotentialImage && coverStatus === "loaded" ? (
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
                <a
                  href={fileUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-lime hover:text-lime"
                >
                  <FileText className="h-3 w-3 text-lime" />
                  {isPdfFile ? "Open PDF Document" : "View Full Certificate"}
                </a>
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
  );
}
