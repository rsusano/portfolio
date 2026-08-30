import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, Film, GripVertical, ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  addMedia,
  deleteMedia,
  fetchProject,
  normalizeExternalUrl,
  reorderMedia,
  updateMedia,
  updateProject,
  uploadFile,
  type MediaRow,
  type ProjectRow,
} from "@/lib/projects-api";
import { ProjectImage } from "@/components/portfolio/ProjectImage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/admin/projects/$id")({
  component: ProjectEditor,
});

function ProjectEditor() {
  const { id } = useParams({ from: "/admin/projects/$id" });

  const [row, setRow] = useState<ProjectRow | null>(null);
  const [media, setMedia] = useState<MediaRow[]>([]);
  const [skillsText, setSkillsText] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchProject(id)
      .then(({ row: r, media: m }) => {
        setRow(r);
        setMedia(m);
        setSkillsText((r.skills ?? []).join(", "));
      })
      .catch((e) => toast.error("Couldn't load project", { description: e.message }));
  }, [id]);

  if (!row) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const set = <K extends keyof ProjectRow>(key: K, value: ProjectRow[K]) =>
    setRow((r) => (r ? { ...r, [key]: value } : r));

  const save = async () => {
    setSaving(true);
    const cleanedUrl = normalizeExternalUrl(row.link_url);
    try {
      await updateProject(id, {
        slug: row.slug,
        title: row.title,
        role: row.role,
        blurb: row.blurb,
        description: row.description,
        skills: skillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        cover_url: row.cover_url,
        published_label: row.published_label,
        link_label: row.link_label?.trim() || null,
        link_url: cleanedUrl,
        link_note: row.link_note?.trim() || null,
        is_published: row.is_published,
      });
      if (cleanedUrl !== row.link_url) {
        set("link_url", cleanedUrl);
      }
      toast.success("Changes saved");
    } catch (e) {
      toast.error("Couldn't save", { description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <Button variant="ghost" size="sm" asChild className="-ml-3 mb-1 text-muted-foreground">
            <Link to="/admin">
              <ArrowLeft />
              Projects
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">
              {row.title || "Untitled project"}
            </h1>
            <Badge variant={row.is_published ? "secondary" : "outline"}>
              {row.is_published ? "Live" : "Draft"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch
              id="published"
              checked={row.is_published}
              onCheckedChange={(v) => set("is_published", v)}
            />
            <Label htmlFor="published" className="text-sm text-muted-foreground">
              Published
            </Label>
          </div>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            Save changes
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
              <CardDescription>Shown on the project card and inside the modal.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={row.title}
                  onChange={(e) => set("title", e.target.value)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="slug">Slug</Label>
                  <Input
                    id="slug"
                    value={row.slug}
                    onChange={(e) => set("slug", e.target.value)}
                    className="font-mono text-xs"
                  />
                  <p className="text-xs text-muted-foreground">Used in the shareable link.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">My role</Label>
                  <Input id="role" value={row.role} onChange={(e) => set("role", e.target.value)} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="blurb">Card blurb</Label>
                <Textarea
                  id="blurb"
                  rows={2}
                  value={row.blurb}
                  onChange={(e) => set("blurb", e.target.value)}
                />
                <p className="text-xs text-muted-foreground">One line shown on the grid card.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Project description</Label>
                <Textarea
                  id="description"
                  rows={9}
                  value={row.description}
                  onChange={(e) => set("description", e.target.value)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="skills">Skills and deliverables</Label>
                  <Input
                    id="skills"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">Comma separated.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="published-label">Published label</Label>
                  <Input
                    id="published-label"
                    value={row.published_label}
                    onChange={(e) => set("published_label", e.target.value)}
                    placeholder="Mar 18, 2026"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Call to action</CardTitle>
              <CardDescription>Optional link clients can open from the modal.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="link-label">Button label</Label>
                  <Input
                    id="link-label"
                    value={row.link_label ?? ""}
                    onChange={(e) => set("link_label", e.target.value)}
                    placeholder="Check it here"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="link-url">URL</Label>
                  <Input
                    id="link-url"
                    value={row.link_url ?? ""}
                    onChange={(e) => set("link_url", e.target.value)}
                    onBlur={(e) => {
                      const cleaned = normalizeExternalUrl(e.target.value);
                      if (cleaned && cleaned !== e.target.value) {
                        set("link_url", cleaned);
                      }
                    }}
                    className="font-mono text-xs"
                    placeholder="https://"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Direct web address (e.g. https://yourstore.com).
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="link-note">Note</Label>
                <Input
                  id="link-note"
                  value={row.link_note ?? ""}
                  onChange={(e) => set("link_note", e.target.value)}
                  placeholder="Password: 1"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Cover image</CardTitle>
              <CardDescription>Shown on the grid card. 1200×750 or larger.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="aspect-[16/10] overflow-hidden rounded-lg border border-border bg-secondary">
                <ProjectImage
                  src={row.cover_url || "/projects/placeholder.svg"}
                  alt="Cover"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <UploadButton
                folder={`${row.slug}/cover`}
                label="Upload cover"
                onUploaded={(url) => set("cover_url", url)}
              />
            </CardContent>
          </Card>

          <MediaCard projectId={id} slug={row.slug} media={media} setMedia={setMedia} />
        </div>
      </div>
    </div>
  );
}

function MediaCard({
  projectId,
  slug,
  media,
  setMedia,
}: {
  projectId: string;
  slug: string;
  media: MediaRow[];
  setMedia: React.Dispatch<React.SetStateAction<MediaRow[]>>;
}) {
  const [embedUrl, setEmbedUrl] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(
      media,
      media.findIndex((m) => m.id === active.id),
      media.findIndex((m) => m.id === over.id),
    );
    setMedia(next);
    reorderMedia(next.map((m) => m.id)).catch((e) =>
      toast.error("Couldn't save the new order", { description: e.message }),
    );
  };

  const attach = async (src: string, kind: "image" | "video") => {
    try {
      const created = await addMedia(projectId, {
        kind,
        src,
        caption: null,
        poster: null,
        position: media.length,
      });
      setMedia((m) => [...m, created]);
      toast.success("Media added");
    } catch (e) {
      toast.error("Couldn't add media", { description: (e as Error).message });
    }
  };

  const remove = async (mediaId: string) => {
    const snapshot = media;
    setMedia((m) => m.filter((x) => x.id !== mediaId));
    try {
      await deleteMedia(mediaId);
    } catch (e) {
      setMedia(snapshot);
      toast.error("Couldn't remove media", { description: (e as Error).message });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Modal media</CardTitle>
        <CardDescription>Screenshots and demo videos inside the project modal.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {media.length > 0 && (
          <>
            <p className="text-xs text-muted-foreground">
              These appear top to bottom in the modal — drag to reorder.
            </p>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              modifiers={[restrictToVerticalAxis, restrictToParentElement]}
              onDragEnd={onDragEnd}
            >
              <SortableContext
                items={media.map((m) => m.id)}
                strategy={verticalListSortingStrategy}
              >
                <ul className="space-y-3">
                  {media.map((m) => (
                    <MediaItem
                      key={m.id}
                      media={m}
                      onRemove={() => remove(m.id)}
                      onUpdate={(patch) =>
                        setMedia((list) =>
                          list.map((x) => (x.id === m.id ? { ...x, ...patch } : x)),
                        )
                      }
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          </>
        )}

        <UploadButton
          folder={`${slug}/media`}
          label="Upload image or video"
          accept="image/*,video/*"
          onUploaded={(url, file) => attach(url, file.type.startsWith("video") ? "video" : "image")}
        />

        <div className="space-y-2">
          <Separator />
          <Label htmlFor="embed" className="text-xs text-muted-foreground">
            Or embed a video (no storage used)
          </Label>
          <div className="flex gap-2">
            <Input
              id="embed"
              value={embedUrl}
              placeholder="YouTube or Loom URL"
              onChange={(e) => setEmbedUrl(e.target.value)}
              className="font-mono text-xs"
            />
            <Button
              variant="outline"
              size="icon"
              aria-label="Add embed"
              onClick={() => {
                if (!embedUrl.trim()) return;
                attach(embedUrl.trim(), "video");
                setEmbedUrl("");
              }}
            >
              <ImagePlus />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MediaItem({
  media,
  onRemove,
  onUpdate,
}: {
  media: MediaRow;
  onRemove: () => void;
  onUpdate: (patch: Partial<MediaRow>) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: media.id,
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`space-y-2.5 rounded-lg border border-border p-3 ${
        isDragging ? "relative z-10 bg-card shadow-lg" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Reorder media"
          className="cursor-grab touch-none text-muted-foreground transition-colors hover:text-foreground active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <div className="h-10 w-14 shrink-0 overflow-hidden rounded border border-border bg-secondary">
          {media.kind === "video" ? (
            <div className="grid h-full w-full place-items-center">
              <Film className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
          ) : (
            <ProjectImage
              src={media.src}
              alt={media.headline ?? media.caption ?? ""}
              className="h-full w-full object-cover object-top"
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <Badge variant="outline" className="font-mono text-[10px] uppercase">
            {media.kind}
          </Badge>
          <p className="mt-1 truncate font-mono text-xs text-muted-foreground">{media.src}</p>
        </div>

        <Button
          variant="ghost"
          size="icon"
          aria-label="Remove media"
          onClick={onRemove}
          className="h-7 w-7 text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="space-y-2 border-t border-border/50 pt-2">
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Headline (optional)</Label>
          <Input
            value={media.headline ?? ""}
            placeholder="e.g. Interactive Bundle Builder"
            onChange={(e) => onUpdate({ headline: e.target.value })}
            onBlur={(e) => updateMedia(media.id, { headline: e.target.value }).catch(() => {})}
            className="h-8 text-xs font-medium"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px] text-muted-foreground">Description (optional)</Label>
          <Textarea
            value={media.description ?? ""}
            placeholder="Describe what is demonstrated in this video or screenshot..."
            rows={2}
            onChange={(e) => onUpdate({ description: e.target.value })}
            onBlur={(e) => updateMedia(media.id, { description: e.target.value }).catch(() => {})}
            className="min-h-[52px] text-xs leading-relaxed"
          />
        </div>
      </div>
    </li>
  );
}

function UploadButton({
  folder,
  label,
  accept = "image/*",
  onUploaded,
}: {
  folder: string;
  label: string;
  accept?: string;
  onUploaded: (url: string, file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onUploaded(await uploadFile(file, folder), file);
    } catch (e) {
      toast.error("Upload failed", { description: (e as Error).message });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <Button
        variant="outline"
        className="w-full"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? <Loader2 className="animate-spin" /> : <Upload />}
        {busy ? "Uploading…" : label}
      </Button>
    </>
  );
}
