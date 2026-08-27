import { getSupabase, isSupabaseConfigured } from "./supabase";

export const LEAD_STATUSES = ["new", "contacted", "qualified", "won", "lost"] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  won: "Won",
  lost: "Lost",
};

export type MessageRow = {
  id: string;
  name: string;
  email: string;
  message: string;
  is_read: boolean;
  status: LeadStatus;
  follow_up_at: string | null;
  created_at: string;
};

export type NoteKind = "note" | "reply";

export type NoteRow = {
  id: string;
  message_id: string;
  body: string;
  kind: NoteKind;
  created_at: string;
};

export type SubmitResult = { ok: true } | { ok: false; error: string };

/**
 * Public submit. Row Level Security allows anonymous inserts into `messages`
 * but no reads, so the form can post without exposing anyone's enquiries.
 */
export async function submitMessage(input: {
  name: string;
  email: string;
  message: string;
}): Promise<SubmitResult> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: "Messaging isn't configured yet. Please use the email link." };
  }

  const name = input.name.trim();
  const email = input.email.trim();
  const message = input.message.trim();

  if (!name || !email || !message) return { ok: false, error: "Please fill in every field." };
  if (message.length < 5) return { ok: false, error: "Please write a little more." };

  const { error } = await getSupabase().from("messages").insert({ name, email, message });

  if (error) {
    console.error("[messages] submit failed:", error);
    return { ok: false, error: "Something went wrong. Please email me directly instead." };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export async function fetchMessages(): Promise<MessageRow[]> {
  const { data, error } = await getSupabase()
    .from("messages")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as MessageRow[];
}

export async function setMessageRead(id: string, isRead: boolean): Promise<void> {
  const { error } = await getSupabase().from("messages").update({ is_read: isRead }).eq("id", id);
  if (error) throw error;
}

export async function updateMessage(
  id: string,
  patch: Partial<Pick<MessageRow, "is_read" | "status" | "follow_up_at">>,
): Promise<void> {
  const { error } = await getSupabase()
    .from("messages")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteMessage(id: string): Promise<void> {
  const { error } = await getSupabase().from("messages").delete().eq("id", id);
  if (error) throw error;
}

export async function fetchNotes(messageId: string): Promise<NoteRow[]> {
  const { data, error } = await getSupabase()
    .from("message_notes")
    .select("*")
    .eq("message_id", messageId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as NoteRow[];
}

export async function addNote(
  messageId: string,
  body: string,
  kind: NoteKind = "note",
): Promise<NoteRow> {
  const { data, error } = await getSupabase()
    .from("message_notes")
    .insert({ message_id: messageId, body: body.trim(), kind })
    .select()
    .single();
  if (error) throw error;
  return data as NoteRow;
}

export async function deleteNote(id: string): Promise<void> {
  const { error } = await getSupabase().from("message_notes").delete().eq("id", id);
  if (error) throw error;
}

/**
 * Streams inserts, updates and deletes on `messages` to the caller. Returns an
 * unsubscribe function. Realtime respects RLS, so this only ever fires for a
 * signed-in dashboard session.
 */
export function subscribeToMessages(key: string, onChange: () => void): () => void {
  if (!isSupabaseConfigured) return () => {};

  const channel = getSupabase()
    .channel(`messages:${key}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, onChange)
    .subscribe();

  return () => {
    void getSupabase().removeChannel(channel);
  };
}

/**
 * Same idea for a single lead's thread, so replies and notes stay in sync
 * across tabs and devices without a reload.
 */
export function subscribeToNotes(messageId: string, onChange: () => void): () => void {
  if (!isSupabaseConfigured) return () => {};

  const channel = getSupabase()
    .channel(`notes:${messageId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "message_notes",
        filter: `message_id=eq.${messageId}`,
      },
      onChange,
    )
    .subscribe();

  return () => {
    void getSupabase().removeChannel(channel);
  };
}
