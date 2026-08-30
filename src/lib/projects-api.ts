import { getSupabase, isSupabaseConfigured } from "./supabase";
import { projects as staticProjects, type Project, type ProjectMedia } from "@/data/projects";

export type ProjectRow = {
  id: string;
  slug: string;
  title: string;
  role: string;
  blurb: string;
  description: string;
  skills: string[];
  cover_url: string | null;
  published_label: string;
  link_label: string | null;
  link_url: string | null;
  link_note: string | null;
  position: number;
  is_published: boolean;
};

export type MediaRow = {
  id: string;
  project_id: string;
  kind: "image" | "video";
  src: string;
  caption: string | null;
  headline?: string | null;
  description?: string | null;
  poster: string | null;
  position: number;
};

const BUCKET = "portfolio";
const FALLBACK_COVER = "/projects/placeholder.svg";

/**
 * Robustly sanitizes URLs entered by users.
 * Handles inputs like:
 * - "Live Link: https://ecomlanderstest.myshopify.com" -> "https://ecomlanderstest.myshopify.com"
 * - "mysite.com" -> "https://mysite.com"
 * - "http://foo.com" -> "http://foo.com"
 */
export function normalizeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Extract http:// or https:// URL if embedded in text (e.g. "Live Link: https://...")
  const urlMatch = trimmed.match(/https?:\/\/[^\s]+/i);
  if (urlMatch) {
    return urlMatch[0];
  }

  // Strip common label prefixes like "link:", "live link:", "url:"
  const stripped = trimmed.replace(/^(?:live\s*)?(?:link|url|site|store)?\s*:\s*/i, "").trim();
  if (!stripped) return null;

  // Ensure scheme
  if (!/^https?:\/\//i.test(stripped)) {
    return `https://${stripped}`;
  }

  return stripped;
}

/** Shape a database row into the Project the public components already render. */
export function toProject(row: ProjectRow, media: MediaRow[]): Project {
  const cleanUrl = normalizeExternalUrl(row.link_url);

  return {
    slug: row.slug,
    title: row.title,
    role: row.role,
    blurb: row.blurb,
    description: row.description,
    skills: row.skills ?? [],
    cover: row.cover_url || FALLBACK_COVER,
    published: row.published_label,
    media: media
      .filter((m) => m.project_id === row.id)
      .sort((a, b) => a.position - b.position)
      .map(
        (m) =>
          ({
            kind: m.kind,
            src: m.src,
            caption: m.caption ?? undefined,
            headline: m.headline ?? undefined,
            description: m.description ?? undefined,
            ...(m.kind === "video" ? { poster: m.poster ?? undefined } : {}),
          }) as ProjectMedia,
      ),
    link: cleanUrl
      ? {
          label: row.link_label?.trim() || "View project",
          url: cleanUrl,
          note: row.link_note?.trim() || undefined,
        }
      : undefined,
  };
}

/**
 * Public read. Falls back to the checked-in static list whenever Supabase is
 * unconfigured, unreachable, or simply empty, so the site never renders blank.
 */
export async function fetchPublicProjects(): Promise<Project[]> {
  if (!isSupabaseConfigured) return staticProjects;

  try {
    const supabase = getSupabase();
    const [{ data: rows, error: rowsError }, { data: media, error: mediaError }] =
      await Promise.all([
        supabase
          .from("projects")
          .select("*")
          .eq("is_published", true)
          .order("position", { ascending: true }),
        supabase.from("project_media").select("*").order("position", { ascending: true }),
      ]);

    if (rowsError || mediaError) throw rowsError ?? mediaError;
    if (!rows?.length) return staticProjects;

    return (rows as ProjectRow[]).map((row) => toProject(row, (media ?? []) as MediaRow[]));
  } catch (error) {
    console.error("[projects] falling back to static content:", error);
    return staticProjects;
  }
}

// ---------------------------------------------------------------------------
// Dashboard reads and writes (all require an authenticated session via RLS)
// ---------------------------------------------------------------------------

export async function fetchAllProjects(): Promise<ProjectRow[]> {
  const { data, error } = await getSupabase()
    .from("projects")
    .select("*")
    .order("position", { ascending: true });
  if (error) throw error;
  return (data ?? []) as ProjectRow[];
}

export async function fetchProject(id: string): Promise<{ row: ProjectRow; media: MediaRow[] }> {
  const supabase = getSupabase();
  const [{ data: row, error: rowError }, { data: media, error: mediaError }] = await Promise.all([
    supabase.from("projects").select("*").eq("id", id).single(),
    supabase
      .from("project_media")
      .select("*")
      .eq("project_id", id)
      .order("position", { ascending: true }),
  ]);
  if (rowError) throw rowError;
  if (mediaError) throw mediaError;
  return { row: row as ProjectRow, media: (media ?? []) as MediaRow[] };
}

export async function createProject(): Promise<ProjectRow> {
  const existing = await fetchAllProjects();
  const nextPosition = existing.length ? Math.max(...existing.map((p) => p.position)) + 1 : 0;

  const { data, error } = await getSupabase()
    .from("projects")
    .insert({
      slug: `untitled-${Date.now()}`,
      title: "Untitled project",
      position: nextPosition,
      is_published: false,
    })
    .select()
    .single();

  if (error) throw error;
  return data as ProjectRow;
}

export async function updateProject(id: string, patch: Partial<ProjectRow>): Promise<void> {
  const { error } = await getSupabase().from("projects").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteProject(id: string): Promise<void> {
  const { error } = await getSupabase().from("projects").delete().eq("id", id);
  if (error) throw error;
}

/** Persist the order produced by dragging cards in the dashboard. */
export async function reorderProjects(orderedIds: string[]): Promise<void> {
  const supabase = getSupabase();
  const results = await Promise.all(
    orderedIds.map((id, position) => supabase.from("projects").update({ position }).eq("id", id)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

/** Every media row across all projects, for the editor's preview. */
export async function fetchAllMedia(): Promise<MediaRow[]> {
  const { data, error } = await getSupabase()
    .from("project_media")
    .select("*")
    .order("position", { ascending: true });
  if (error) throw error;
  return (data ?? []) as MediaRow[];
}

export async function addMedia(
  projectId: string,
  media: Omit<MediaRow, "id" | "project_id">,
): Promise<MediaRow> {
  const { data, error } = await getSupabase()
    .from("project_media")
    .insert({ ...media, project_id: projectId })
    .select()
    .single();
  if (error) throw error;
  return data as MediaRow;
}

export async function updateMedia(id: string, patch: Partial<MediaRow>): Promise<void> {
  const { error } = await getSupabase().from("project_media").update(patch).eq("id", id);
  if (error) throw error;
}

/** Persist the order media appears in inside the project modal. */
export async function reorderMedia(orderedIds: string[]): Promise<void> {
  const supabase = getSupabase();
  const results = await Promise.all(
    orderedIds.map((id, position) =>
      supabase.from("project_media").update({ position }).eq("id", id),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

export async function deleteMedia(id: string): Promise<void> {
  const { error } = await getSupabase().from("project_media").delete().eq("id", id);
  if (error) throw error;
}

/** Upload to Supabase Storage and hand back a public URL. */
export async function uploadFile(file: File, folder: string): Promise<string> {
  const supabase = getSupabase();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").toLowerCase();
  const path = `${folder}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { cacheControl: "31536000", upsert: false });
  if (error) throw error;

  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
