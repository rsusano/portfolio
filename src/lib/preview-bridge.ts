/**
 * The message channel between the dashboard editor and the live preview iframe.
 *
 * The editor holds unsaved edits in memory and streams them to the preview, so
 * the middle panel reflects what you're typing before anything is written to
 * the database.
 */

import type { ResolvedSection } from "./content-api";
import type { Project } from "@/data/projects";

export const PREVIEW_FLAG = "__preview";
export const PREVIEW_DEVICE = "__device";

export type PreviewDevice = "desktop" | "mobile";

export function previewDevice(): PreviewDevice | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  if (!params.has(PREVIEW_FLAG)) return null;
  return params.get(PREVIEW_DEVICE) === "mobile" ? "mobile" : "desktop";
}

/** Editor → preview: render this content. */
export type ContentMessage = {
  type: "portfolio:content";
  sections: ResolvedSection[];
  /** Unsaved project edits, so the Work grid previews them too. */
  projects: Project[];
};

/** Editor → preview: highlight and scroll to this section. */
export type SelectMessage = {
  type: "portfolio:select";
  key: string | null;
};

/** Preview → editor: the visitor clicked into this section. */
export type ClickMessage = {
  type: "portfolio:clicked";
  key: string;
};

/** Preview → editor: the iframe is listening. */
export type ReadyMessage = { type: "portfolio:ready" };

export type PreviewMessage = ContentMessage | SelectMessage | ClickMessage | ReadyMessage;

export function isPreviewWindow(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).has(PREVIEW_FLAG);
}

export function postToParent(message: PreviewMessage) {
  if (typeof window === "undefined" || window.parent === window) return;
  window.parent.postMessage(message, window.location.origin);
}

export function postToPreview(frame: HTMLIFrameElement | null, message: PreviewMessage) {
  frame?.contentWindow?.postMessage(message, window.location.origin);
}
