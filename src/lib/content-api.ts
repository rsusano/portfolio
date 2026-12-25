import { getSupabase, isSupabaseConfigured } from "./supabase";
import {
  SECTIONS,
  getDefinition,
  isSidebarSection,
  normalizeHeroPhrases,
  type Heading,
  type ItemData,
  type SectionDefinition,
  type SettingValue,
} from "@/data/site-content";

export type SectionRow = {
  key: string;
  position: number;
  is_visible: boolean;
  heading: Heading | null;
  settings: Record<string, SettingValue>;
};

export type SectionItemRow = {
  id: string;
  section_key: string;
  position: number;
  data: ItemData;
};

/** A section definition with any saved overrides folded in. */
export type ResolvedSection = {
  key: string;
  definition: SectionDefinition;
  position: number;
  isVisible: boolean;
  heading: Heading | null;
  settings: Record<string, SettingValue>;
  items: ItemData[];
};

function resolve(
  definition: SectionDefinition,
  row: SectionRow | undefined,
  items: SectionItemRow[],
): ResolvedSection {
  return {
    key: definition.key,
    definition,
    position: row?.position ?? definition.position,
    isVisible: row?.is_visible ?? true,
    heading: row?.heading ?? definition.heading,
    // Spread defaults first so fields added in code appear without a migration.
    settings: resolveSettings(definition, row),
    // Once a section has been saved the database owns its list, including an
    // intentionally empty one. Only unsaved sections fall back to defaults.
    items: row
      ? items
          .filter((i) => i.section_key === definition.key)
          .sort((a, b) => a.position - b.position)
          .map((i) => i.data)
      : definition.items,
  };
}

function resolveSettings(
  definition: SectionDefinition,
  row: SectionRow | undefined,
): Record<string, SettingValue> {
  const settings: Record<string, SettingValue> = {
    ...definition.settings,
    ...(row?.settings ?? {}),
  };
  if (definition.key === "hero") {
    // Prefer a saved phrase list. Otherwise rebuild pairs from the old word list
    // so a live hero keeps its current words and each one gets a matching accent.
    settings.phrases = normalizeHeroPhrases(
      row?.settings as Record<string, unknown> | undefined,
      definition.settings,
    );
  }
  return settings;
}

/** Defaults only — used for the first server render and as the safety net. */
export function defaultSections(): ResolvedSection[] {
  return SECTIONS.map((d) => resolve(d, undefined, []));
}

/**
 * Public read for the homepage. Falls back to the checked-in defaults whenever
 * Supabase is unconfigured or unreachable, so editing can never blank the site.
 */
export async function fetchSiteContent(): Promise<ResolvedSection[]> {
  if (!isSupabaseConfigured) return defaultSections();

  try {
    const supabase = getSupabase();
    const [{ data: rows, error: rowsError }, { data: items, error: itemsError }] =
      await Promise.all([
        supabase.from("sections").select("*").order("position", { ascending: true }),
        supabase.from("section_items").select("*").order("position", { ascending: true }),
      ]);

    if (rowsError || itemsError) throw rowsError ?? itemsError;
    if (!rows?.length) return defaultSections();

    const byKey = new Map((rows as SectionRow[]).map((r) => [r.key, r]));

    return SECTIONS.map((d) =>
      resolve(d, byKey.get(d.key), (items ?? []) as SectionItemRow[]),
    ).sort((a, b) => a.position - b.position);
  } catch (error) {
    console.error("[content] falling back to default copy:", error);
    return defaultSections();
  }
}

// ---------------------------------------------------------------------------
// Dashboard reads and writes (all require an authenticated session via RLS)
// ---------------------------------------------------------------------------

/**
 * Copy the code defaults into the database the first time the dashboard opens.
 * Existing rows are left untouched, so this is safe to call on every visit.
 */
export async function seedSections(): Promise<void> {
  const supabase = getSupabase();

  const { data: existing, error } = await supabase.from("sections").select("key");
  if (error) throw error;

  const have = new Set((existing ?? []).map((r) => (r as { key: string }).key));
  const missing = SECTIONS.filter((d) => !have.has(d.key));

  if (missing.length) {
    const { error: insertError } = await supabase.from("sections").insert(
      missing.map((d) => ({
        key: d.key,
        position: d.position,
        is_visible: true,
        heading: d.heading,
        settings: d.settings,
      })),
    );
    if (insertError) throw insertError;

    const seedItems = missing.flatMap((d) =>
      d.items.map((data, position) => ({ section_key: d.key, position, data })),
    );
    if (seedItems.length) {
      const { error: itemsError } = await supabase.from("section_items").insert(seedItems);
      if (itemsError) throw itemsError;
    }
  }

  // Contact used to be code-only, so an existing row can still have no links.
  await ensureContactLinks(supabase);
}

async function ensureContactLinks(supabase: ReturnType<typeof getSupabase>): Promise<void> {
  const contact = getDefinition("contact");
  if (!contact?.items.length) return;

  const read = async () => {
    const { data, error } = await supabase
      .from("section_items")
      .select("id, position, data")
      .eq("section_key", "contact")
      .order("position", { ascending: true });
    if (error) throw error;
    return (data ?? []) as SectionItemRow[];
  };

  let rows = await read();
  if (!rows.length) {
    const { error } = await supabase.from("section_items").insert(
      contact.items.map((data, position) => ({ section_key: "contact", position, data })),
    );
    if (error) throw error;
    rows = await read();
  }

  // React Strict Mode can seed twice before either insert finishes. If every
  // contact link is still a default, collapse exact duplicates.
  const linkKey = (item: ItemData) =>
    [item.label, item.href, item.icon, item.style].map((value) => String(value ?? "")).join("|");
  const defaults = new Set(contact.items.map(linkKey));
  if (!rows.every((row) => defaults.has(linkKey(row.data)))) return;

  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  for (const row of rows) {
    const key = linkKey(row.data);
    if (seen.has(key)) duplicateIds.push(row.id);
    else seen.add(key);
  }
  if (!duplicateIds.length) return;

  const { error } = await supabase.from("section_items").delete().in("id", duplicateIds);
  if (error) throw error;
}

export async function fetchSectionsForAdmin(): Promise<ResolvedSection[]> {
  const supabase = getSupabase();
  const [{ data: rows, error: rowsError }, { data: items, error: itemsError }] = await Promise.all([
    supabase.from("sections").select("*").order("position", { ascending: true }),
    supabase.from("section_items").select("*").order("position", { ascending: true }),
  ]);
  if (rowsError) throw rowsError;
  if (itemsError) throw itemsError;

  const byKey = new Map(((rows ?? []) as SectionRow[]).map((r) => [r.key, r]));

  return SECTIONS.map((d) => resolve(d, byKey.get(d.key), (items ?? []) as SectionItemRow[])).sort(
    (a, b) => a.position - b.position,
  );
}

export async function fetchSectionItems(key: string): Promise<SectionItemRow[]> {
  const { data, error } = await getSupabase()
    .from("section_items")
    .select("*")
    .eq("section_key", key)
    .order("position", { ascending: true });
  if (error) throw error;
  return (data ?? []) as SectionItemRow[];
}

export async function updateSection(
  key: string,
  patch: Partial<Pick<SectionRow, "is_visible" | "heading" | "settings">>,
): Promise<void> {
  const { error } = await getSupabase()
    .from("sections")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("key", key);
  if (error) throw error;
}

export async function reorderSections(orderedKeys: string[]): Promise<void> {
  const supabase = getSupabase();
  const results = await Promise.all(
    orderedKeys.map((key, position) =>
      supabase.from("sections").update({ position }).eq("key", key),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

export async function addSectionItem(key: string): Promise<SectionItemRow> {
  const definition = getDefinition(key);
  const existing = await fetchSectionItems(key);
  const position = existing.length ? Math.max(...existing.map((i) => i.position)) + 1 : 0;

  // Start from empty strings (or empty lists) so the form renders every field.
  const blank: ItemData = {};
  for (const field of definition?.itemFields ?? []) {
    blank[field.key] = field.type === "list" ? [] : "";
  }

  const { data, error } = await getSupabase()
    .from("section_items")
    .insert({ section_key: key, position, data: blank })
    .select()
    .single();
  if (error) throw error;
  return data as SectionItemRow;
}

export async function updateSectionItem(id: string, data: ItemData): Promise<void> {
  const { error } = await getSupabase().from("section_items").update({ data }).eq("id", id);
  if (error) throw error;
}

export async function deleteSectionItem(id: string): Promise<void> {
  const { error } = await getSupabase().from("section_items").delete().eq("id", id);
  if (error) throw error;
}

/** A section as held in the editor, including unsaved items. */
export type DraftSection = ResolvedSection & {
  itemRows: Array<{ id: string; data: ItemData }>;
};

/** Everything the editor needs in one call, with item ids preserved. */
export async function fetchDraft(): Promise<DraftSection[]> {
  const supabase = getSupabase();
  const [sections, { data: items, error }] = await Promise.all([
    fetchSectionsForAdmin(),
    supabase.from("section_items").select("*").order("position", { ascending: true }),
  ]);
  if (error) throw error;

  const rows = (items ?? []) as SectionItemRow[];

  const drafts = sections.map((section) => ({
    ...section,
    itemRows: rows
      .filter((i) => i.section_key === section.key)
      .sort((a, b) => a.position - b.position)
      .map((i) => ({ id: i.id, data: i.data })),
  }));

  // Keep profile-panel blocks grouped above page sections so saving
  // never rewrites homepage order just because a sidebar block moved.
  return [
    ...drafts.filter((d) => isSidebarSection(d.key)).sort((a, b) => a.position - b.position),
    ...drafts.filter((d) => !isSidebarSection(d.key)).sort((a, b) => a.position - b.position),
  ];
}

/**
 * Write the whole editor state in one go: section order, visibility, headings,
 * settings, and every item (added, edited, reordered or removed).
 *
 * Items whose id starts with `new-` haven't been saved yet; anything missing
 * from the draft that exists in the database is treated as deleted.
 */
export async function saveDraft(drafts: DraftSection[]): Promise<void> {
  const supabase = getSupabase();

  const sectionWrites = drafts.map((draft, position) =>
    supabase
      .from("sections")
      .update({
        position,
        is_visible: draft.isVisible,
        heading: draft.heading,
        settings: draft.settings,
        updated_at: new Date().toISOString(),
      })
      .eq("key", draft.key),
  );

  const { data: existing, error: existingError } = await supabase
    .from("section_items")
    .select("id, section_key");
  if (existingError) throw existingError;

  const keptIds = new Set(
    drafts.flatMap((d) => d.itemRows.map((i) => i.id)).filter((id) => !id.startsWith("new-")),
  );
  const editedKeys = new Set(drafts.map((d) => d.key));
  const removedIds = (existing ?? [])
    .filter((row) => {
      const item = row as { id: string; section_key: string };
      return editedKeys.has(item.section_key) && !keptIds.has(item.id);
    })
    .map((row) => (row as { id: string }).id);

  const itemWrites = drafts.flatMap((draft) =>
    draft.itemRows.map((item, position) =>
      item.id.startsWith("new-")
        ? supabase
            .from("section_items")
            .insert({ section_key: draft.key, position, data: item.data })
        : supabase.from("section_items").update({ position, data: item.data }).eq("id", item.id),
    ),
  );

  const results = await Promise.all([
    ...sectionWrites,
    ...itemWrites,
    ...(removedIds.length ? [supabase.from("section_items").delete().in("id", removedIds)] : []),
  ]);

  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

/**
 * Persist project card edits made from the homepage editor.
 *
 * Only the fields the Work grid shows are written here; long-form description,
 * media and links stay on the dedicated project page.
 */
export async function saveProjectCards(
  drafts: Array<{
    id: string;
    title: string;
    role: string;
    blurb: string;
    cover_url: string | null;
    is_published: boolean;
  }>,
  removedIds: string[],
): Promise<void> {
  const supabase = getSupabase();

  const writes = drafts.map((draft, position) =>
    supabase
      .from("projects")
      .update({
        title: draft.title,
        role: draft.role,
        blurb: draft.blurb,
        cover_url: draft.cover_url,
        is_published: draft.is_published,
        position,
      })
      .eq("id", draft.id),
  );

  const results = await Promise.all([
    ...writes,
    ...(removedIds.length ? [supabase.from("projects").delete().in("id", removedIds)] : []),
  ]);

  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

export async function reorderSectionItems(orderedIds: string[]): Promise<void> {
  const supabase = getSupabase();
  const results = await Promise.all(
    orderedIds.map((id, position) =>
      supabase.from("section_items").update({ position }).eq("id", id),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}
