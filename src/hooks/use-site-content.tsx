import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { defaultSections, fetchSiteContent, type ResolvedSection } from "@/lib/content-api";
import { isPreviewWindow, postToParent, type PreviewMessage } from "@/lib/preview-bridge";
import type { Project } from "@/data/projects";

const SiteContentContext = createContext<ResolvedSection[]>(defaultSections());
/** Non-null only inside the dashboard preview frame. */
const PreviewProjectsContext = createContext<Project[] | null>(null);

/**
 * Loads homepage copy once and shares it with every section.
 *
 * The first render always uses the checked-in defaults so the server and client
 * markup agree; saved content swaps in after hydration.
 */
export function SiteContentProvider({
  children,
  initial,
}: {
  children: ReactNode;
  initial?: ResolvedSection[];
}) {
  const [sections, setSections] = useState<ResolvedSection[]>(initial ?? defaultSections);
  const [previewProjects, setPreviewProjects] = useState<Project[] | null>(null);

  useEffect(() => {
    // Already resolved on the server for the first paint.
    if (initial) return;

    let active = true;
    fetchSiteContent()
      .then((next) => {
        if (active) setSections(next);
      })
      .catch(() => {
        /* fetchSiteContent already falls back to defaults */
      });
    return () => {
      active = false;
    };
  }, [initial]);

  usePreviewChannel(setSections, setPreviewProjects);

  return (
    <SiteContentContext.Provider value={sections}>
      <PreviewProjectsContext.Provider value={previewProjects}>
        {children}
      </PreviewProjectsContext.Provider>
    </SiteContentContext.Provider>
  );
}

/** Projects being edited in the dashboard, or null on the real site. */
export function usePreviewProjects(): Project[] | null {
  return useContext(PreviewProjectsContext);
}

const HIGHLIGHT_STYLE = `
  [data-preview-selected="true"] {
    outline: 2px solid var(--lime, #b9ff3c);
    outline-offset: 4px;
    border-radius: 12px;
  }
  [data-preview-hover]:hover {
    outline: 1px dashed color-mix(in srgb, var(--lime, #b9ff3c) 60%, transparent);
    outline-offset: 4px;
    border-radius: 12px;
    cursor: pointer;
  }
`;

/**
 * When the page is loaded inside the dashboard's preview frame, take content
 * from the editor instead of the database and report clicks back so the editor
 * can follow along.
 */
function usePreviewChannel(
  setSections: (sections: ResolvedSection[]) => void,
  setProjects: (projects: Project[]) => void,
) {
  useEffect(() => {
    if (!isPreviewWindow()) return;

    const style = document.createElement("style");
    style.textContent = HIGHLIGHT_STYLE;
    document.head.appendChild(style);

    const sectionElements = () =>
      Array.from(
        document.querySelectorAll<HTMLElement>("section[id], [data-preview-section]"),
      );

    const markHoverable = () => {
      for (const el of sectionElements()) el.dataset.previewHover = "";
    };

    const isShown = (el: HTMLElement) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const select = (key: string | null) => {
      let scrolled = false;
      for (const el of sectionElements()) {
        const previewKey = el.dataset.previewSection;
        const isMatch =
          el.id === key ||
          previewKey === key ||
          (key === "hero" && el.id === "top");
        if (isMatch) {
          el.dataset.previewSelected = "true";
          if (!scrolled && isShown(el)) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
            scrolled = true;
          }
        } else {
          delete el.dataset.previewSelected;
        }
      }
    };

    const onMessage = (event: MessageEvent<PreviewMessage>) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (data?.type === "portfolio:content") {
        setSections(data.sections);
        setProjects(data.projects);
        // New content may have added sections, so re-tag after it paints.
        requestAnimationFrame(markHoverable);
      } else if (data?.type === "portfolio:select") {
        select(data.key);
      }
    };

    // Report the section under the pointer without swallowing the click, so
    // links and buttons in the preview still behave normally.
    const previewKeyFromEvent = (event: Event) => {
      const path = event.composedPath();
      for (const node of path) {
        if (!(node instanceof HTMLElement) || !isShown(node)) continue;
        const sidebarKey = node.dataset.previewSection;
        if (sidebarKey) return sidebarKey;
        if (node.matches("section[id]")) return node.id === "top" ? "hero" : node.id;
      }
      const target = event.target;
      if (!(target instanceof Element)) return null;
      const sidebarBlock = target.closest<HTMLElement>("[data-preview-section]");
      if (sidebarBlock?.dataset.previewSection && isShown(sidebarBlock)) {
        return sidebarBlock.dataset.previewSection;
      }
      const section = target.closest<HTMLElement>("section[id]");
      if (!section || !isShown(section)) return null;
      return section.id === "top" ? "hero" : section.id;
    };

    const onPointerDown = (event: PointerEvent) => {
      const key = previewKeyFromEvent(event);
      if (!key) return;
      postToParent({ type: "portfolio:clicked", key });
    };

    window.addEventListener("message", onMessage);
    document.addEventListener("pointerdown", onPointerDown, true);
    markHoverable();
    postToParent({ type: "portfolio:ready" });

    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("pointerdown", onPointerDown, true);
      style.remove();
    };
  }, [setSections, setProjects]);
}

/** Every section in display order, hidden ones removed. */
export function useVisibleSections(): ResolvedSection[] {
  const sections = useContext(SiteContentContext);
  return useMemo(() => sections.filter((s) => s.isVisible), [sections]);
}

/** One section's resolved content, falling back to its defaults. */
export function useSection(key: string): ResolvedSection {
  const sections = useContext(SiteContentContext);
  const found = sections.find((s) => s.key === key);
  if (found) return found;
  const fallback = defaultSections().find((s) => s.key === key);
  if (!fallback) throw new Error(`Unknown section: ${key}`);
  return fallback;
}

/** Read a settings value as a string, with a safe default. */
export function text(section: ResolvedSection, key: string, fallback = ""): string {
  const value = section.settings[key];
  return typeof value === "string" ? value : fallback;
}

/** Read a settings value as a list of strings. */
export function list(section: ResolvedSection, key: string): string[] {
  const value = section.settings[key];
  return Array.isArray(value) && value.every((entry) => typeof entry === "string")
    ? value
    : [];
}

/** Read the hero phrase pairs, ignoring any leftover plain-string lists. */
export function phrases(section: ResolvedSection): Array<{ accent: string; word: string }> {
  const value = section.settings.phrases;
  if (!Array.isArray(value)) return [];
  return value.filter(
    (entry): entry is { accent: string; word: string } =>
      !!entry &&
      typeof entry === "object" &&
      typeof entry.accent === "string" &&
      typeof entry.word === "string",
  );
}

/** Read a field from a repeatable item as a string. */
export function itemText(item: Record<string, unknown>, key: string): string {
  const value = item[key];
  return typeof value === "string" ? value : "";
}

/** Read a field from a repeatable item as a list of strings. */
export function itemList(item: Record<string, unknown>, key: string): string[] {
  const value = item[key];
  return Array.isArray(value) ? (value as string[]) : [];
}
