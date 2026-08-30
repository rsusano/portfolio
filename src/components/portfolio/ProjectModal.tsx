import { useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { motion } from "motion/react";
import { Check, ChevronLeft, ChevronRight, ExternalLink, Link2, X } from "lucide-react";
import { ProjectImage } from "./ProjectImage";
import type { Project, ProjectMedia } from "@/data/projects";

const EMBED_HOSTS = /(youtube\.com|youtu\.be|loom\.com|vimeo\.com|player\.)/;

export type ModalTextSize = "compact" | "normal" | "large";

export function ProjectModal({
  projects,
  index,
  textSize = "large",
  hideVideoDownload = true,
  onIndexChange,
  onClose,
}: {
  projects: Project[];
  index: number | null;
  textSize?: ModalTextSize;
  hideVideoDownload?: boolean;
  onIndexChange: (i: number) => void;
  onClose: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const project = index === null ? null : projects[index];

  // Typography scale based on chosen size
  const fontStyles = {
    compact: {
      tag: "text-[10px]",
      title: "text-lg md:text-xl",
      role: "text-[13px]",
      sublabel: "text-[10px]",
      desc: "text-[13px]",
      skill: "text-[9px]",
      btn: "text-[12px]",
      headline: "text-sm",
      mediaDesc: "text-[12px]",
    },
    normal: {
      tag: "text-[11px]",
      title: "text-xl md:text-2xl",
      role: "text-[14px]",
      sublabel: "text-[11px]",
      desc: "text-[14px]",
      skill: "text-[10px]",
      btn: "text-[13px]",
      headline: "text-base",
      mediaDesc: "text-[14px]",
    },
    large: {
      tag: "text-[12px]",
      title: "text-2xl md:text-3xl",
      role: "text-[16px] font-medium",
      sublabel: "text-[12px]",
      desc: "text-[15px] md:text-[16px]",
      skill: "text-[11px]",
      btn: "text-[14px]",
      headline: "text-lg md:text-xl",
      mediaDesc: "text-[15px]",
    },
  }[textSize];

  // Reset scroll position whenever a different project is loaded into the modal.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [index]);

  return (
    <DialogPrimitive.Root open={index !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/90 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          onKeyDown={(e) => {
            if (index === null) return;
            if (e.key === "ArrowRight") onIndexChange((index + 1) % projects.length);
            if (e.key === "ArrowLeft")
              onIndexChange((index - 1 + projects.length) % projects.length);
          }}
          className="fixed left-1/2 top-1/2 z-50 flex h-[92vh] w-[calc(100vw-1rem)] sm:w-[96vw] max-w-[1400px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
        >
          {project && (
            <>
              <div className="relative flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card/40 px-4 py-3.5 backdrop-blur-md sm:px-6 md:px-8">
                <div className="min-w-0 flex-1">
                  <p className={`font-mono uppercase tracking-widest text-lime ${fontStyles.tag}`}>
                    {"{% project %}"}
                  </p>
                  <DialogPrimitive.Title className={`mt-0.5 line-clamp-2 font-medium leading-snug break-words ${fontStyles.title}`}>
                    {project.title}
                  </DialogPrimitive.Title>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <CopyLinkButton slug={project.slug} />
                  <DialogPrimitive.Close
                    aria-label="Close"
                    className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:border-lime hover:text-lime"
                  >
                    <X className="h-4 w-4" />
                  </DialogPrimitive.Close>
                </div>
              </div>

              <div ref={scrollRef} className="relative flex-1 overflow-y-auto overflow-x-hidden">
                {/* Ambient glow to match the page background */}
                <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-lime/10 blur-3xl" />
                <div className="pointer-events-none absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-signal/5 blur-3xl" />

                <div className="relative grid min-w-0 gap-8 px-4 py-6 sm:px-6 md:px-8 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-10">
                  <aside className="min-w-0 w-full lg:sticky lg:top-0 lg:self-start">
                    <DialogPrimitive.Description className="sr-only">
                      {project.blurb}
                    </DialogPrimitive.Description>

                    <Field label="My role" labelClass={fontStyles.sublabel} valueClass={fontStyles.role}>
                      {project.role}
                    </Field>

                    {/* Headings only appear when there's something under them,
                        so a half-filled project doesn't render bare labels. */}
                    {(project.description || project.blurb) && (
                      <div className="mt-6">
                        <p className={`font-mono uppercase tracking-widest text-muted-foreground ${fontStyles.sublabel}`}>
                          Project description
                        </p>
                        <p className={`mt-2 leading-relaxed text-muted-foreground break-words ${fontStyles.desc}`}>
                          {project.description || project.blurb}
                        </p>
                      </div>
                    )}

                    {project.skills.length > 0 && (
                      <div className="mt-6">
                        <p className={`font-mono uppercase tracking-widest text-muted-foreground ${fontStyles.sublabel}`}>
                          Skills and deliverables
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {project.skills.map((s) => (
                            <span
                              key={s}
                              className={`rounded-md border border-border px-2.5 py-1 font-mono uppercase tracking-wider text-muted-foreground break-words ${fontStyles.skill}`}
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {project.published && (
                      <p className={`mt-6 border-t border-dashed border-border pt-4 font-mono uppercase tracking-widest text-muted-foreground ${fontStyles.sublabel}`}>
                        Published {project.published}
                      </p>
                    )}

                    {project.link && (
                      <a
                        href={project.link.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className={`mt-4 inline-flex items-center gap-2 rounded-full bg-lime px-4 py-2 font-medium text-primary-foreground transition-transform hover:-translate-y-0.5 ${fontStyles.btn}`}
                      >
                        {project.link.label}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {project.link?.note && (
                      <p className={`mt-2 font-mono text-muted-foreground break-words ${fontStyles.sublabel}`}>
                        {project.link.note}
                      </p>
                    )}
                  </aside>

                  <div className="min-w-0 w-full space-y-8">
                    {project.media.map((m, i) => (
                      <MediaBlock
                        key={`${project.slug}-${i}`}
                        media={m}
                        alt={project.title}
                        hideVideoDownload={hideVideoDownload}
                        headlineClass={fontStyles.headline}
                        descClass={fontStyles.mediaDesc}
                      />
                    ))}
                  </div>
                </div>

                <MoreWork projects={projects} current={index ?? -1} onSelect={onIndexChange} />
              </div>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Field({
  label,
  labelClass = "text-[10px]",
  valueClass = "text-[13px]",
  children,
}: {
  label: string;
  labelClass?: string;
  valueClass?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className={`font-mono uppercase tracking-widest text-muted-foreground ${labelClass}`}>
        {label}
      </p>
      <p className={`mt-1 text-foreground ${valueClass}`}>{children}</p>
    </div>
  );
}

function MediaBlock({
  media,
  alt,
  hideVideoDownload = true,
  headlineClass = "text-base",
  descClass = "text-[13px]",
}: {
  media: ProjectMedia;
  alt: string;
  hideVideoDownload?: boolean;
  headlineClass?: string;
  descClass?: string;
}) {
  const [failed, setFailed] = useState(false);

  const frame = "overflow-hidden rounded-xl border border-border bg-card shadow-md";

  let inner: React.ReactNode;

  if (media.kind === "video" && !failed) {
    inner = EMBED_HOSTS.test(media.src) ? (
      <iframe
        src={media.src}
        title={media.headline ?? media.caption ?? alt}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        className="aspect-video w-full"
      />
    ) : (
      <video
        src={media.src}
        poster={media.poster}
        controls
        controlsList={hideVideoDownload ? "nodownload" : undefined}
        onContextMenu={hideVideoDownload ? (e) => e.preventDefault() : undefined}
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
        className="aspect-video w-full bg-ink"
      />
    );
  } else {
    inner = (
      <ProjectImage
        src={media.kind === "image" ? media.src : (media.poster ?? "")}
        alt={media.headline ?? media.caption ?? alt}
        className="w-full object-cover"
      />
    );
  }

  return (
    <figure className="space-y-3">
      {(media.headline || media.description) && (
        <div className="space-y-1 pt-1">
          {media.headline && (
            <h4 className={`font-medium text-foreground tracking-tight ${headlineClass}`}>
              {media.headline}
            </h4>
          )}
          {media.description && (
            <p className={`leading-relaxed text-muted-foreground ${descClass}`}>
              {media.description}
            </p>
          )}
        </div>
      )}

      <div className={frame}>{inner}</div>

      {media.caption && !media.headline && !media.description && (
        <figcaption className="mt-2 text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          {media.caption}
        </figcaption>
      )}
    </figure>
  );
}

function MoreWork({
  projects,
  current,
  onSelect,
}: {
  projects: Project[];
  current: number;
  onSelect: (i: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);

  const others = projects
    .map((p, i) => ({ project: p, index: i }))
    .filter((entry) => entry.index !== current);

  if (others.length === 0) return null;

  const scrollBy = (dir: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: dir * Math.max(track.clientWidth * 0.8, 280), behavior: "smooth" });
  };

  return (
    <div className="relative w-full max-w-full border-t border-border bg-card/30 px-4 py-5 backdrop-blur-md sm:px-6 md:px-8">
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-lime">
          <span className="text-muted-foreground">//</span>
          More work
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            aria-label="Scroll to previous projects"
            className="grid h-9 w-9 place-items-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:border-lime hover:text-lime"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label="Scroll to next projects"
            className="grid h-9 w-9 place-items-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:border-lime hover:text-lime"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="flex w-full max-w-full snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {others.map(({ project, index }) => (
          <motion.button
            key={project.slug}
            type="button"
            whileHover={{ y: -2 }}
            onClick={() => onSelect(index)}
            className="group w-[240px] shrink-0 snap-start overflow-hidden rounded-xl border border-border bg-card text-left transition-colors hover:border-lime/60"
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-background">
              <ProjectImage
                src={project.cover}
                alt={project.title}
                className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
              />
            </div>
            <p className="line-clamp-2 p-3 text-[13px] leading-snug transition-colors group-hover:text-lime">
              {project.title}
            </p>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

function CopyLinkButton({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    const url = `${window.location.origin}/?project=${slug}#work`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      /* clipboard unavailable — nothing useful to show the user */
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-background px-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-lime hover:text-lime"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-lime" /> : <Link2 className="h-3.5 w-3.5" />}
      <span className="hidden sm:inline">{copied ? "Copied" : "Copy link"}</span>
    </button>
  );
}
