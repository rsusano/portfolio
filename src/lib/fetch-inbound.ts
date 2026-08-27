import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { ParsedMail } from "mailparser";
import type { ImapFlow } from "imapflow";

export type InboundEmail = {
  id: string;
  from: string;
  subject: string;
  body: string;
  date: string;
};

export type FetchInboundResult =
  { ok: true; emails: InboundEmail[] } | { ok: false; error: string };

const MAX_EMAILS = 20;
const LOOKBACK_DAYS = 180;
const SUMMARY_DAYS = 30;
const SUMMARY_SCAN = 300;

/**
 * Reads replies from a single client out of your Gmail over IMAP.
 *
 * Deliberately narrow: it only ever searches for mail from the one address
 * belonging to the lead you're looking at, so the dashboard never pulls in
 * the rest of your inbox.
 */
export const fetchInbound = createServerFn({ method: "POST" })
  .validator((data: { accessToken: string; email: string }) => data)
  .handler(async ({ data }): Promise<FetchInboundResult> => {
    const user = process.env.GMAIL_USER?.trim();
    const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");

    if (!user || !pass || pass === "PASTE_YOUR_APP_PASSWORD_HERE") {
      return { ok: false, error: "Email isn't set up yet." };
    }

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

    if (!supabaseUrl || !supabaseKey) {
      return { ok: false, error: "Supabase isn't configured on the server." };
    }

    const { data: auth, error: authError } = await createClient(
      supabaseUrl,
      supabaseKey,
    ).auth.getUser(data.accessToken);

    if (authError || !auth?.user) {
      return { ok: false, error: "You're signed out. Refresh and sign in again." };
    }

    const address = data.email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
      return { ok: false, error: "Invalid address." };
    }

    const { simpleParser } = await import("mailparser");

    try {
      const client = await getConnection(user, pass);
      const lock = await client.getMailboxLock("INBOX");

      try {
        const since = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
        const uids = await client.search({ from: address, since }, { uid: true });

        if (!uids || uids.length === 0) return { ok: true, emails: [] };

        const recent = uids.slice(-MAX_EMAILS);
        const emails: InboundEmail[] = [];

        for await (const message of client.fetch(
          { uid: recent.join(",") },
          { uid: true, envelope: true, source: true },
        )) {
          if (!message.source) continue;

          // simpleParser is overloaded for callbacks, which confuses the
          // promise return type, so the result is narrowed explicitly.
          const parsed = (await simpleParser(message.source)) as unknown as ParsedMail;
          const body = (parsed.text ?? "").trim();

          emails.push({
            id: `imap-${message.uid}`,
            from: address,
            subject: parsed.subject ?? "(no subject)",
            body: stripQuotedReply(body),
            date: (parsed.date ?? message.envelope?.date ?? new Date()).toISOString(),
          });
        }

        emails.sort((a, b) => a.date.localeCompare(b.date));
        return { ok: true, emails };
      } finally {
        lock.release();
      }
    } catch (err) {
      // A broken pipe or timed-out session must not be reused next call.
      await closeConnection();

      console.error("[inbound] fetch failed:", err);
      const message = err instanceof Error ? err.message : "Unknown error";
      return {
        ok: false,
        error: message.toLowerCase().includes("invalid credentials")
          ? "Gmail rejected the login. Make sure IMAP is enabled in Gmail settings."
          : `Couldn't read inbox: ${message}`,
      };
    }
  });

export type InboundSummary = { email: string; date: string; subject: string };

/**
 * A lightweight sweep of the inbox for replies from any known lead.
 *
 * Only envelopes are fetched, never message bodies, so this stays cheap
 * enough to run on a timer while the dashboard is open. It powers the
 * notification bell; the full thread is loaded separately per lead.
 */
export const fetchInboundSummary = createServerFn({ method: "POST" })
  .validator((data: { accessToken: string; emails: string[] }) => data)
  .handler(async ({ data }): Promise<{ ok: true; replies: InboundSummary[] } | { ok: false }> => {
    const user = process.env.GMAIL_USER?.trim();
    const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
    if (!user || !pass || pass === "PASTE_YOUR_APP_PASSWORD_HERE") return { ok: false };

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (!supabaseUrl || !supabaseKey) return { ok: false };

    const { data: auth } = await createClient(supabaseUrl, supabaseKey).auth.getUser(
      data.accessToken,
    );
    if (!auth?.user) return { ok: false };

    const wanted = new Set(data.emails.map((e) => e.trim().toLowerCase()).filter(Boolean));
    if (wanted.size === 0) return { ok: true, replies: [] };

    try {
      const client = await getConnection(user, pass);
      const lock = await client.getMailboxLock("INBOX");

      try {
        const since = new Date(Date.now() - SUMMARY_DAYS * 24 * 60 * 60 * 1000);
        const uids = await client.search({ since }, { uid: true });
        if (!uids || uids.length === 0) return { ok: true, replies: [] };

        const replies: InboundSummary[] = [];

        for await (const message of client.fetch(
          { uid: uids.slice(-SUMMARY_SCAN).join(",") },
          { uid: true, envelope: true },
        )) {
          const from = message.envelope?.from?.[0]?.address?.toLowerCase();
          if (!from || !wanted.has(from)) continue;

          replies.push({
            email: from,
            date: (message.envelope?.date ?? new Date()).toISOString(),
            subject: message.envelope?.subject ?? "(no subject)",
          });
        }

        return { ok: true, replies };
      } finally {
        lock.release();
      }
    } catch (err) {
      await closeConnection();
      console.warn("[inbound] summary failed:", (err as Error)?.message ?? err);
      return { ok: false };
    }
  });

/**
 * A single IMAP session is reused across polls. Reconnecting on every check
 * would mean a TLS handshake and login each time — about a second of latency,
 * and enough repeated logins for Gmail to start throttling.
 */
let pool: { client: ImapFlow; user: string } | null = null;
let connecting: Promise<ImapFlow> | null = null;

async function getConnection(user: string, pass: string): Promise<ImapFlow> {
  if (pool && pool.user === user && pool.client.usable) return pool.client;
  if (connecting) return connecting;

  connecting = (async () => {
    await closeConnection();

    const { ImapFlow } = await import("imapflow");
    const client = new ImapFlow({
      host: "imap.gmail.com",
      port: 993,
      secure: true,
      auth: { user, pass },
      logger: false,
      // Keeps the session alive between polls rather than idling out.
      socketTimeout: 5 * 60 * 1000,
    });

    // An unhandled 'error' event on an EventEmitter takes down the whole Node
    // process, so a flaky socket must always find a listener here.
    client.on("error", (err) => {
      console.warn("[inbound] imap connection dropped:", (err as Error)?.message ?? err);
      pool = null;
    });
    client.on("close", () => {
      pool = null;
    });

    try {
      await client.connect();
    } catch (err) {
      pool = null;
      client.close();
      throw err;
    }

    pool = { client, user };
    return client;
  })();

  try {
    return await connecting;
  } finally {
    connecting = null;
  }
}

async function closeConnection() {
  const existing = pool;
  pool = null;
  if (existing) await existing.client.logout().catch(() => {});
}

/**
 * Trims the quoted history mail clients append, so the thread shows only what
 * the person actually wrote this time.
 */
function stripQuotedReply(body: string) {
  const markers = [
    // Mail clients wrap this attribution across lines, so it can't be matched
    // as a single line: "On <date> <name> <address>\nwrote:".
    /^On\s[\s\S]{0,400}?\bwrote:/m,
    /^-{2,}\s*Original Message\s*-{2,}/im,
    /^_{10,}$/m,
    /^From:\s.+$/m,
    /^Sent from my /m,
  ];

  let cut = body.length;
  for (const marker of markers) {
    const match = marker.exec(body);
    if (match && match.index < cut) cut = match.index;
  }

  return (
    body
      .slice(0, cut)
      .replace(/(\n\s*>.*)+$/g, "")
      .trim() || body.trim()
  );
}
