import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarClock,
  Loader2,
  Mail,
  MailOpen,
  RefreshCw,
  Send,
  StickyNote,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase";
import { sendReply } from "@/lib/send-reply";
import { fetchInbound, type InboundEmail } from "@/lib/fetch-inbound";
import {
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  addNote,
  deleteMessage,
  deleteNote,
  fetchNotes,
  subscribeToNotes,
  updateMessage,
  type LeadStatus,
  type MessageRow,
  type NoteKind,
  type NoteRow,
} from "@/lib/messages-api";
import { useMessages } from "@/hooks/use-messages";
import { markLeadSeen } from "@/hooks/use-reply-alerts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/admin/messages")({
  // Lets the notification bell link straight to one lead.
  validateSearch: (search: Record<string, unknown>) => ({
    id: typeof search.id === "string" ? search.id : undefined,
  }),
  component: Messages,
});

type Filter = "all" | "unread" | LeadStatus;

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  ...LEAD_STATUSES.map((s) => ({ key: s as Filter, label: LEAD_STATUS_LABELS[s] })),
];

const INBOX_POLL_MS = 5_000;

const STATUS_STYLES: Record<LeadStatus, string> = {
  new: "border-sky-500/40 bg-sky-500/10 text-sky-400",
  contacted: "border-amber-500/40 bg-amber-500/10 text-amber-400",
  qualified: "border-violet-500/40 bg-violet-500/10 text-violet-400",
  won: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
  lost: "border-border bg-secondary text-muted-foreground",
};

function Messages() {
  const { id: linkedId } = Route.useSearch();
  const { rows, setRows, loading } = useMessages("inbox");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(linkedId ?? null);

  const unreadCount = rows.filter((r) => !r.is_read).length;

  const visible = useMemo(() => {
    if (filter === "all") return rows;
    if (filter === "unread") return rows.filter((r) => !r.is_read);
    return rows.filter((r) => r.status === filter);
  }, [rows, filter]);

  const selected = rows.find((r) => r.id === selectedId) ?? null;

  // Following a notification link should jump to that lead, even if the list
  // loaded after the route did.
  useEffect(() => {
    const linked = linkedId ? rows.find((r) => r.id === linkedId) : undefined;
    if (!linked) return;

    setSelectedId(linked.id);
    setFilter("all");
    markLeadSeen(linked.email);
    if (!linked.is_read) void patch(linked, { is_read: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedId, rows]);

  // Keep a sensible selection as the list changes underneath us.
  useEffect(() => {
    if (visible.length === 0) {
      setSelectedId(null);
    } else if (!visible.some((r) => r.id === selectedId)) {
      setSelectedId(visible[0].id);
    }
  }, [visible, selectedId]);

  const patch = async (row: MessageRow, changes: Partial<MessageRow>) => {
    const snapshot = rows;
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, ...changes } : r)));
    try {
      await updateMessage(row.id, changes);
    } catch (e) {
      setRows(snapshot);
      toast.error("Couldn't save", { description: (e as Error).message });
    }
  };

  const remove = async (row: MessageRow) => {
    if (!confirm(`Delete the message from ${row.name}? This can't be undone.`)) return;
    const snapshot = rows;
    setRows((rs) => rs.filter((r) => r.id !== row.id));
    try {
      await deleteMessage(row.id);
      toast.success("Message deleted");
    } catch (e) {
      setRows(snapshot);
      toast.error("Couldn't delete", { description: (e as Error).message });
    }
  };

  // Opening a message counts as reading it, including any emailed replies
  // from that person that the bell was flagging.
  const open = (row: MessageRow) => {
    setSelectedId(row.id);
    markLeadSeen(row.email);
    if (!row.is_read) void patch(row, { is_read: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Messages</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} total
            {unreadCount > 0 && ` · ${unreadCount} unread`} · updates live
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-border p-1">
          {FILTERS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-md px-3 py-1.5 text-xs transition-colors ${
                filter === key
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No messages yet"
          description="Enquiries from your contact form will land here the moment they're sent."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Card className="overflow-hidden p-0">
            {visible.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">Nothing in this view.</p>
            ) : (
              <ul className="divide-y divide-border">
                {visible.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => open(row)}
                      className={`w-full px-4 py-3 text-left transition-colors hover:bg-secondary/60 ${
                        row.id === selectedId ? "bg-secondary" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`truncate text-sm ${row.is_read ? "" : "font-semibold"}`}>
                          {row.name}
                        </span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {new Date(row.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-muted-foreground">{row.message}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <StatusBadge status={row.status} />
                        {!row.is_read && <Badge variant="secondary">New</Badge>}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {selected ? (
            <MessageDetail
              key={selected.id}
              row={selected}
              onPatch={(changes) => patch(selected, changes)}
              onDelete={() => remove(selected)}
            />
          ) : (
            <EmptyState title="Select a message" description="Pick a lead from the list." />
          )}
        </div>
      )}
    </div>
  );
}

function MessageDetail({
  row,
  onPatch,
  onDelete,
}: {
  row: MessageRow;
  onPatch: (changes: Partial<MessageRow>) => void;
  onDelete: () => void;
}) {
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [inbound, setInbound] = useState<InboundEmail[]>([]);
  const [loadingInbound, setLoadingInbound] = useState(true);
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<NoteKind>("reply");
  const [subject, setSubject] = useState(`Re: your message on my portfolio`);
  const [saving, setSaving] = useState(false);
  const draftRef = useRef<HTMLTextAreaElement>(null);
  const inflight = useRef(false);
  const received = new Date(row.created_at);

  const loadNotes = useCallback(async () => {
    try {
      setNotes(await fetchNotes(row.id));
    } catch (e) {
      console.warn("[notes]", e);
    }
  }, [row.id]);

  useEffect(() => {
    void loadNotes();
    return subscribeToNotes(row.id, () => void loadNotes());
  }, [row.id, loadNotes]);

  // Their replies live in Gmail, not the database, so they're pulled in on
  // demand each time a lead is opened.
  const loadInbound = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      // At a 5s interval a slow mailbox could otherwise stack up requests.
      if (inflight.current) return;
      inflight.current = true;

      if (!silent) setLoadingInbound(true);
      try {
        const { data: sessionData } = await getSupabase().auth.getSession();
        const accessToken = sessionData.session?.access_token;
        if (!accessToken) return;

        const result = await fetchInbound({ data: { accessToken, email: row.email } });
        if (result.ok) {
          setInbound(result.emails);
          // You're looking right at it, so it shouldn't also ring the bell.
          markLeadSeen(row.email);
        } else {
          console.warn("[inbound]", result.error);
        }
      } finally {
        inflight.current = false;
        if (!silent) setLoadingInbound(false);
      }
    },
    [row.email],
  );

  // Gmail can't push to us, so the mailbox is polled while a lead is open.
  // Polling pauses on a hidden tab and resumes immediately on return, which
  // keeps it responsive without hammering IMAP in the background.
  useEffect(() => {
    setInbound([]);
    void loadInbound();

    const poll = setInterval(() => {
      if (document.visibilityState === "visible") void loadInbound({ silent: true });
    }, INBOX_POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") void loadInbound({ silent: true });
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [loadInbound]);

  // One timeline: their original enquiry, their emailed replies, your sent
  // replies and your private notes, all in the order they happened.
  const timeline = useMemo(() => {
    const entries = [
      ...notes.map((n) => ({
        id: n.id,
        kind: n.kind === "reply" ? ("sent" as const) : ("note" as const),
        body: n.body,
        at: n.created_at,
      })),
      ...inbound.map((e) => ({
        id: e.id,
        kind: "received" as const,
        body: e.body,
        at: e.date,
      })),
    ];
    return entries.sort((a, b) => a.at.localeCompare(b.at));
  }, [notes, inbound]);

  const submit = async () => {
    const body = draft.trim();
    if (!body) return;
    setSaving(true);

    try {
      if (mode === "reply") {
        const { data: sessionData } = await getSupabase().auth.getSession();
        const accessToken = sessionData.session?.access_token;

        if (!accessToken) {
          toast.error("You're signed out", { description: "Refresh and sign in again." });
          return;
        }

        const result = await sendReply({
          data: {
            accessToken,
            to: row.email,
            toName: row.name,
            subject,
            body,
            quoted: `On ${received.toLocaleString()}, ${row.name} wrote:\n${row.message}`,
          },
        });

        if (!result.ok) {
          toast.error("Couldn't send", { description: result.error });
          return;
        }

        toast.success(`Reply sent to ${row.email}`);
        if (row.status === "new") onPatch({ status: "contacted" });
      }

      // Both replies and notes land in the same thread, tagged by kind.
      const note = await addNote(row.id, body, mode);
      setNotes((n) => [...n, note]);
      setDraft("");
    } catch (e) {
      toast.error("Something went wrong", { description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const removeNote = async (id: string) => {
    const snapshot = notes;
    setNotes((n) => n.filter((x) => x.id !== id));
    try {
      await deleteNote(id);
    } catch (e) {
      setNotes(snapshot);
      toast.error("Couldn't delete note", { description: (e as Error).message });
    }
  };

  return (
    <Card>
      <CardHeader className="gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="text-lg">{row.name}</CardTitle>
            <CardDescription>
              <a href={`mailto:${row.email}`} className="font-mono hover:text-foreground">
                {row.email}
              </a>
              {" · "}
              {received.toLocaleDateString()} at{" "}
              {received.toLocaleTimeString([], { timeStyle: "short" })}
            </CardDescription>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setMode("reply");
                draftRef.current?.focus();
              }}
            >
              <Send /> Reply
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={row.is_read ? "Mark unread" : "Mark read"}
              onClick={() => onPatch({ is_read: !row.is_read })}
            >
              {row.is_read ? <MailOpen /> : <Mail />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete"
              onClick={onDelete}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 />
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <Select value={row.status} onValueChange={(v) => onPatch({ status: v as LeadStatus })}>
              <SelectTrigger id="status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEAD_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {LEAD_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="follow-up">Follow up on</Label>
            <Input
              id="follow-up"
              type="date"
              value={row.follow_up_at ? row.follow_up_at.slice(0, 10) : ""}
              onChange={(e) =>
                onPatch({
                  follow_up_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                })
              }
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="rounded-lg border border-border bg-secondary/40 p-4">
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{row.message}</p>
        </div>

        <Separator />

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-medium">Conversation</h3>
            {loadingInbound && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
            <div className="flex-1" />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void loadInbound()}
              title="Checks automatically every 5 seconds"
              disabled={loadingInbound}
              className="h-7 text-xs text-muted-foreground"
            >
              <RefreshCw className="h-3 w-3" />
              Check for replies
            </Button>
          </div>

          {timeline.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nothing yet. Replies you send, their answers, and your private notes all appear here.
            </p>
          ) : (
            <ul className="space-y-2">
              {timeline.map((entry) => (
                <li
                  key={entry.id}
                  className={`group rounded-lg border px-3 py-2 text-sm ${
                    entry.kind === "sent"
                      ? "ml-8 border-sky-500/30 bg-sky-500/5"
                      : entry.kind === "received"
                        ? "mr-8 border-border bg-secondary/40"
                        : "border-dashed border-border"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="whitespace-pre-wrap leading-relaxed">{entry.body}</p>
                    {entry.kind !== "received" && (
                      <button
                        type="button"
                        onClick={() => removeNote(entry.id)}
                        aria-label="Delete"
                        className="shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <span className="mt-1 block text-[11px] text-muted-foreground">
                    {entry.kind === "sent"
                      ? "You · sent by email"
                      : entry.kind === "received"
                        ? `${row.name} · replied by email`
                        : "Private note"}{" "}
                    · {new Date(entry.at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-2 rounded-lg border border-border p-3">
            <div className="flex gap-1 rounded-md border border-border p-0.5 text-xs">
              {(
                [
                  { key: "reply", label: "Reply by email", Icon: Send },
                  { key: "note", label: "Private note", Icon: StickyNote },
                ] as const
              ).map(({ key, label, Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMode(key)}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded px-2 py-1.5 transition-colors ${
                    mode === key
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {mode === "reply" && (
              <div className="space-y-1.5">
                <Label htmlFor="subject" className="text-xs text-muted-foreground">
                  Subject
                </Label>
                <Input
                  id="subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
            )}

            <Textarea
              ref={draftRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                mode === "reply"
                  ? `Hi ${row.name.split(" ")[0]}, thanks for reaching out…`
                  : "Sent a quote for the theme migration, waiting to hear back…"
              }
              rows={5}
            />

            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-muted-foreground">
                {mode === "reply"
                  ? `Goes to ${row.email}, copy to your inbox`
                  : "Only you will ever see this"}
              </p>
              <Button size="sm" onClick={submit} disabled={!draft.trim() || saving}>
                {saving && <Loader2 className="animate-spin" />}
                {mode === "reply" ? "Send reply" : "Add note"}
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wide ${STATUS_STYLES[status]}`}
    >
      {LEAD_STATUS_LABELS[status]}
    </span>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <Card>
      <CardHeader>
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-secondary">
          <Mail className="h-5 w-5 text-muted-foreground" />
        </div>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
    </Card>
  );
}
