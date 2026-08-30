import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SectionHeader } from "./About";
import { ProjectImage } from "./ProjectImage";
import { ProjectModal } from "./ProjectModal";
import { projects as staticProjects, type Project } from "@/data/projects";
import { fetchPublicProjects } from "@/lib/projects-api";
import { text, usePreviewProjects, useSection } from "@/hooks/use-site-content";

const DEFAULT_PAGE_SIZE = 6;

export function Work() {
  const sectionRef = useRef<HTMLElement>(null);
  const section = useSection("work");
  const { heading } = section;
  const pageSize = clampPageSize(text(section, "cardsPerPage"));
  const modalTextSize = (text(section, "modalTextSize") || "large") as "compact" | "normal" | "large";
  const hideVideoDownload = text(section, "hideVideoDownload") !== "false";
  const [page, setPage] = useState(0);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  // Rendered from the static list first so the section never flashes empty,
  // then swapped for whatever the dashboard has published.
  const [saved, setSaved] = useState<Project[]>(staticProjects);
  // Inside the dashboard preview, unsaved edits win over what's published.
  const previewProjects = usePreviewProjects();
  const projects = previewProjects ?? saved;

  useEffect(() => {
    let cancelled = false;
    fetchPublicProjects().then((list) => {
      if (!cancelled) setSaved(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Open straight to a project when the page is loaded from a shared "copy link" URL.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("project");
    if (!slug) return;
    const i = projects.findIndex((p) => p.slug === slug);
    if (i === -1) return;
    setPage(Math.floor(i / pageSize));
    setOpenIndex(i);
  }, [projects, pageSize]);

  const pageCount = Math.ceil(projects.length / pageSize);
  // Changing the page size can leave the viewer past the last page.
  const currentPage = Math.min(page, Math.max(pageCount - 1, 0));
  const start = currentPage * pageSize;
  const visible = projects.slice(start, start + pageSize);

  const scrollToWork = () => {
    if (sectionRef.current) {
      const navOffset = 70;
      const targetY = sectionRef.current.getBoundingClientRect().top + window.pageYOffset - navOffset;
      window.scrollTo({ top: Math.max(0, targetY), behavior: "smooth" });
    }
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    scrollToWork();
  };

  return (
    <section ref={sectionRef} id="work" className="relative py-14">
      <SectionHeader {...heading!} />

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((p, i) => (
          <motion.button
            key={p.slug}
            type="button"
            onClick={() => setOpenIndex(start + i)}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.04 }}
            className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card text-left transition-all hover:-translate-y-0.5 hover:border-lime/60"
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-background">
              <ProjectImage
                src={p.cover}
                alt={p.title}
                className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
              <span className="absolute bottom-3 left-3 translate-y-2 rounded-full border border-lime/40 bg-ink/80 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-lime opacity-0 backdrop-blur-sm transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                View project ↗
              </span>
            </div>

            <div className="flex flex-1 flex-col gap-2 p-4">
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                ./{String(start + i + 1).padStart(2, "0")} · {p.role}
              </span>
              <h3 className="text-base font-medium leading-snug transition-colors group-hover:text-lime">
                {p.title}
              </h3>
              <p className="text-[13px] leading-relaxed text-muted-foreground">{p.blurb}</p>
            </div>
          </motion.button>
        ))}
      </div>

      {pageCount > 1 && (
        <div className="mt-8 flex items-center justify-center gap-2">
          <PageArrow
            label="Previous page"
            disabled={currentPage === 0}
            onClick={() => handlePageChange(Math.max(0, currentPage - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </PageArrow>

          {Array.from({ length: pageCount }).map((_, k) => (
            <button
              key={k}
              type="button"
              onClick={() => handlePageChange(k)}
              aria-label={`Go to page ${k + 1}`}
              aria-current={k === currentPage ? "page" : undefined}
              className={`grid h-9 w-9 place-items-center rounded-full border font-mono text-[12px] transition-all ${
                k === currentPage
                  ? "border-lime bg-lime/10 text-lime shadow-[0_0_12px_var(--lime)]"
                  : "border-border bg-background text-muted-foreground hover:border-muted-foreground hover:text-foreground"
              }`}
            >
              {k + 1}
            </button>
          ))}

          <PageArrow
            label="Next page"
            disabled={currentPage === pageCount - 1}
            onClick={() => handlePageChange(Math.min(pageCount - 1, currentPage + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </PageArrow>
        </div>
      )}

      <ProjectModal
        projects={projects}
        index={openIndex}
        textSize={modalTextSize}
        hideVideoDownload={hideVideoDownload}
        onIndexChange={(i) => {
          setOpenIndex(i);
          setPage(Math.floor(i / pageSize));
        }}
        onClose={() => setOpenIndex(null)}
      />
    </section>
  );
}

/** Keep a hand-typed setting from producing zero or absurd page sizes. */
function clampPageSize(raw: string): number {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_PAGE_SIZE;
  return Math.min(Math.max(parsed, 1), 12);
}

function PageArrow({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid h-9 w-9 place-items-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:border-lime hover:text-lime disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  );
}
