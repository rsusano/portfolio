import { getSupabase, isSupabaseConfigured } from "./supabase";
import {
  SECTIONS,
  getDefinition,
  type Heading,
  type ItemData,
  type SectionDefinition,
} from "@/data/site-content";

export type SectionRow = {
  key: string;
  position: number;
  is_visible: boolean;
  heading: Heading | null;
  settings: Record<string, string | string[]>;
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
  settings: Record<string, string | string[]>;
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
    settings: { ...definition.settings, ...(row?.settings ?? {}) },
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
  if (!missing.length) return;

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
  if (!seedItems.length) return;

  const { error: itemsError } = await supabase.from("section_items").insert(seedItems);
  if (itemsError) throw itemsError;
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
