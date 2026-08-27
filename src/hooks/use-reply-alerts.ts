import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { fetchInboundSummary, type InboundSummary } from "@/lib/fetch-inbound";
import type { MessageRow } from "@/lib/messages-api";

const POLL_MS = 15_000;
const SEEN_KEY = "portfolio:leads-seen";

type SeenMap = Record<string, string>;

function readSeen(): SeenMap {
  if (typeof localStorage === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as SeenMap;
  } catch {
    return {};
  }
}

/** Records that everything from this address up to now has been read. */
export function markLeadSeen(email: string) {
  if (typeof localStorage === "undefined") return;
  const seen = readSeen();
  seen[email.toLowerCase()] = new Date().toISOString();
  localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  window.dispatchEvent(new Event("leads-seen-changed"));
}

export type ReplyAlert = InboundSummary & { name: string; messageId: string };

/**
 * Watches the inbox for replies from known leads and reports the ones that
 * arrived after you last opened that lead.
 *
 * "Seen" is tracked in localStorage rather than the database because these
 * emails live in Gmail and have no row of their own to mark as read.
 */
export function useReplyAlerts(rows: MessageRow[]): ReplyAlert[] {
  const [replies, setReplies] = useState<InboundSummary[]>([]);
  const [seen, setSeen] = useState<SeenMap>(() => readSeen());

  useEffect(() => {
    const sync = () => setSeen(readSeen());
    window.addEventListener("leads-seen-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("leads-seen-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // Joined into a primitive so the poll doesn't restart on every render.
  const addressKey = rows
    .map((r) => r.email.toLowerCase())
    .sort()
    .join(",");

  const check = useCallback(async () => {
    if (!addressKey) return;
    try {
      const { data: sessionData } = await getSupabase().auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) return;

      const result = await fetchInboundSummary({
        data: { accessToken, emails: addressKey.split(",") },
      });
      if (result.ok) setReplies(result.replies);
    } catch (err) {
      console.warn("[alerts]", err);
    }
  }, [addressKey]);

  useEffect(() => {
    void check();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void check();
    }, POLL_MS);

    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [check]);

  const byEmail = new Map(rows.map((r) => [r.email.toLowerCase(), r]));

  return replies
    .filter((reply) => {
      const lead = byEmail.get(reply.email);
      if (!lead) return false;
      // Ignore anything at or before the message that created the lead.
      if (reply.date <= lead.created_at) return false;
      const lastSeen = seen[reply.email];
      return !lastSeen || reply.date > lastSeen;
    })
    .map((reply) => {
      const lead = byEmail.get(reply.email)!;
      return { ...reply, name: lead.name, messageId: lead.id };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}
