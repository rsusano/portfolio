import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import {
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Film,
  GripVertical,
  Loader2,
  Monitor,
  Plus,
  RotateCw,
  Smartphone,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchDraft,
  saveDraft,
  saveProjectCards,
  seedSections,
  type DraftSection,
  type ResolvedSection,
} from "@/lib/content-api";
import {
  addMedia,
  createProject,
  deleteMedia,
  fetchAllMedia,
  fetchAllProjects,
  reorderMedia,
  toProject,
  updateMedia,
  uploadFile,
  type MediaRow,
  type ProjectRow,
} from "@/lib/projects-api";
import {
  PREVIEW_DEVICE,
  PREVIEW_FLAG,
  postToPreview,
  type PreviewMessage,
} from "@/lib/preview-bridge";
import {
  isSidebarSection,
  type Field,
  type Heading,
  type HeroPhrase,
  type ItemData,
  type SettingValue,
} from "@/data/site-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichTextEditor } from "@/components/ui/rich-text";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ProjectImage } from "@/components/portfolio/ProjectImage";

export const Route = createFileRoute("/admin/content/")({
  component: HomepageEditor,
});

type Device = "desktop" | "mobile";

const PREVIEW_DESKTOP_WIDTH = 1280;

function HomepageEditor() {
  const [drafts, setDrafts] = useState<DraftSection[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [allMedia, setAllMedia] = useState<MediaRow[]>([]);
  const [removedProjectIds, setRemovedProjectIds] = useState<string[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [device, setDevice] = useState<Device>("desktop");

  const frame = useRef<HTMLIFrameElement>(null);
  const previewHost = useRef<HTMLDivElement>(null);
  const previewReady = useRef(false);
  const [previewHostWidth, setPreviewHostWidth] = useState(0);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    seedSections()
      .then(() => Promise.all([fetchDraft(), fetchAllProjects(), fetchAllMedia()]))
      .then(([rows, projectRows, mediaRows]) => {
        setDrafts(rows);
        setProjects(projectRows);
        setAllMedia(mediaRows);
        setSelectedKey(rows[0]?.key ?? null);
      })
      .catch((e) => toast.error("Couldn't load your homepage", { description: e.message }))
      .finally(() => setLoading(false));
  }, []);

  // Stream the working copy into the preview so it matches what's on screen.
  const pushContent = useCallback(
    (rows: DraftSection[], projectRows: ProjectRow[], mediaRows: MediaRow[]) => {
      if (!previewReady.current) return;
      const sections: ResolvedSection[] = rows.map((draft) => ({
        ...draft,
        items: draft.itemRows.map((i) => i.data),
      }));
      postToPreview(frame.current, {
        type: "portfolio:content",
        sections,
        projects: projectRows.filter((p) => p.is_published).map((row) => toProject(row, mediaRows)),
      });
    },
    [],
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent<PreviewMessage>) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === "portfolio:ready") {
        previewReady.current = true;
        pushContent(drafts, projects, allMedia);
        postToPreview(frame.current, { type: "portfolio:select", key: selectedKey });
      } else if (event.data?.type === "portfolio:clicked") {
        setSelectedKey(event.data.key);
        setOpenItemId(null);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [drafts, projects, allMedia, selectedKey, pushContent]);

  useEffect(() => {
    pushContent(drafts, projects, allMedia);
  }, [drafts, projects, allMedia, pushContent]);

  useEffect(() => {
    postToPreview(frame.current, { type: "portfolio:select", key: selectedKey });
  }, [selectedKey]);

  useEffect(() => {
    previewReady.current = false;
  }, [device]);

  useEffect(() => {
    if (loading) return;
    const host = previewHost.current;
    if (!host) return;
    const update = () => setPreviewHostWidth(host.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(host);
    return () => observer.disconnect();
  }, [loading]);

  const patch = (key: string, changes: Partial<DraftSection>) => {
    setDrafts((rows) => rows.map((r) => (r.key === key ? { ...r, ...changes } : r)));
    setDirty(true);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const activeSidebar = isSidebarSection(String(active.id));
    const overSidebar = isSidebarSection(String(over.id));
    if (activeSidebar !== overSidebar) return;
    setDrafts((rows) =>
      arrayMove(
        rows,
        rows.findIndex((r) => r.key === active.id),
        rows.findIndex((r) => r.key === over.id),
      ),
    );
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveDraft(drafts);
      await saveProjectCards(projects, removedProjectIds);
      // Re-read so newly inserted rows pick up their real database ids.
      const [nextDrafts, nextProjects] = await Promise.all([fetchDraft(), fetchAllProjects()]);
      setDrafts(nextDrafts);
      setProjects(nextProjects);
      setRemovedProjectIds([]);
      setDirty(false);
      toast.success("Saved — your homepage is live");
    } catch (e) {
      toast.error("Couldn't save", { description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const selected = useMemo(
    () => drafts.find((d) => d.key === selectedKey) ?? null,
    [drafts, selectedKey],
  );

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <h1 className="text-sm font-medium">Homepage</h1>
        {dirty ? (
          <Badge variant="outline" className="text-[10px]">
            Unsaved changes
          </Badge>
        ) : null}

        <div className="flex-1" />

        <div className="flex items-center rounded-md border border-border p-0.5">
          <DeviceButton
            active={device === "desktop"}
            onClick={() => setDevice("desktop")}
            label="Desktop preview"
          >
            <Monitor className="h-3.5 w-3.5" />
          </DeviceButton>
          <DeviceButton
            active={device === "mobile"}
            onClick={() => setDevice("mobile")}
            label="Mobile preview"
          >
            <Smartphone className="h-3.5 w-3.5" />
          </DeviceButton>
        </div>

        <Button
          variant="ghost"
          size="icon"
          aria-label="Reload preview"
          onClick={() => {
            previewReady.current = false;
            if (frame.current) frame.current.src = frame.current.src;
          }}
        >
          <RotateCw />
        </Button>

        <Button onClick={save} disabled={saving || !dirty} size="sm">
          {saving ? <Loader2 className="animate-spin" /> : null}
          {dirty ? "Save" : "Saved"}
        </Button>
      </div>

      <div className="flex min-h-0 flex-1">
        <aside className="w-60 shrink-0 overflow-y-auto border-r border-border p-2">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            onDragEnd={onDragEnd}
          >
            <p className="px-2 pb-2 pt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Profile panel
            </p>
            <SortableContext
              items={drafts.filter((d) => isSidebarSection(d.key)).map((d) => d.key)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-0.5">
                {drafts
                  .filter((d) => isSidebarSection(d.key))
                  .map((draft) => (
                    <SectionRow
                      key={draft.key}
                      draft={draft}
                      active={draft.key === selectedKey}
                      onSelect={() => {
                        setSelectedKey(draft.key);
                        setOpenItemId(null);
                      }}
                      onToggle={() => patch(draft.key, { isVisible: !draft.isVisible })}
                    />
                  ))}
              </div>
            </SortableContext>

            <p className="px-2 pb-2 pt-4 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Page sections
            </p>
            <SortableContext
              items={drafts.filter((d) => !isSidebarSection(d.key)).map((d) => d.key)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-0.5">
                {drafts
                  .filter((d) => !isSidebarSection(d.key))
                  .map((draft) => (
                    <SectionRow
                      key={draft.key}
                      draft={draft}
                      active={draft.key === selectedKey}
                      onSelect={() => {
                        setSelectedKey(draft.key);
                        setOpenItemId(null);
                      }}
                      onToggle={() => patch(draft.key, { isVisible: !draft.isVisible })}
                    />
                  ))}
              </div>
            </SortableContext>
          </DndContext>
        </aside>

        <main className="flex min-w-0 flex-1 justify-center overflow-auto bg-secondary/40">
          <div ref={previewHost} className="flex h-full w-full justify-center">
            {(() => {
              // Desktop preview fills the pane. Below 1280px we keep a 1280
              // canvas so lg/xl layouts stay intact, then scale it down to fit.
              const desktopWidth = Math.max(previewHostWidth, PREVIEW_DESKTOP_WIDTH);
              const frameWidth = device === "mobile" ? 390 : desktopWidth;
              const scale =
                device === "desktop" &&
                previewHostWidth > 0 &&
                previewHostWidth < PREVIEW_DESKTOP_WIDTH
                  ? previewHostWidth / PREVIEW_DESKTOP_WIDTH
                  : 1;
              const scaled = scale < 1;
              return (
                <div
                  className={`h-full overflow-hidden bg-background ${
                    device === "mobile"
                      ? "rounded-lg border border-border shadow-sm"
                      : "w-full"
                  }`}
                  style={device === "mobile" ? { width: frameWidth } : undefined}
                >
                  <iframe
                    key={device}
                    ref={frame}
                    src={`/?${PREVIEW_FLAG}=1&${PREVIEW_DEVICE}=${device}`}
                    title="Homepage preview"
                    className="border-0"
                    style={{
                      width: frameWidth,
                      height: scaled ? `${100 / scale}%` : "100%",
                      transform: scaled ? `scale(${scale})` : undefined,
                      transformOrigin: "top left",
                    }}
                  />
                </div>
              );
            })()}
          </div>
        </main>

        <aside className="w-80 shrink-0 overflow-y-auto border-l border-border">
          {selected ? (
            <SettingsPanel
              draft={selected}
              openItemId={openItemId}
              onOpenItem={setOpenItemId}
              onPatch={(changes) => patch(selected.key, changes)}
              projects={projects}
              onProjectsChange={(next) => {
                setProjects(next);
                setDirty(true);
              }}
              onProjectRemoved={(id) => {
                setRemovedProjectIds((ids) => [...ids, id]);
                setDirty(true);
              }}
              allMedia={allMedia}
              onMediaChange={setAllMedia}
            />
          ) : (
            <p className="p-4 text-sm text-muted-foreground">Pick a section to edit.</p>
          )}
        </aside>
      </div>
    </div>
  );
}

function DeviceButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={`grid h-6 w-7 place-items-center rounded transition-colors ${
        active ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function SectionRow({
  draft,
  active,
  onSelect,
  onToggle,
}: {
  draft: DraftSection;
  active: boolean;
  onSelect: () => void;
  onToggle: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: draft.key,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group flex items-center gap-1 rounded-md px-1.5 py-1.5 text-sm transition-colors ${
        active ? "bg-secondary" : "hover:bg-secondary/60"
      } ${isDragging ? "relative z-10 shadow-lg" : ""} ${draft.isVisible ? "" : "opacity-50"}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${draft.definition.label}`}
        className="cursor-grab touch-none text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>

      <button type="button" onClick={onSelect} className="flex-1 truncate text-left">
        {draft.definition.label}
      </button>

      <button
        type="button"
        onClick={onToggle}
        aria-label={draft.isVisible ? "Hide section" : "Show section"}
        className="text-muted-foreground transition-colors hover:text-foreground"
      >
        {draft.isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

function SettingsPanel({
  draft,
  openItemId,
  onOpenItem,
  onPatch,
  projects,
  onProjectsChange,
  onProjectRemoved,
  allMedia,
  onMediaChange,
}: {
  draft: DraftSection;
  openItemId: string | null;
  onOpenItem: (id: string | null) => void;
  onPatch: (changes: Partial<DraftSection>) => void;
  projects: ProjectRow[];
  onProjectsChange: (next: ProjectRow[]) => void;
  onProjectRemoved: (id: string) => void;
  allMedia: MediaRow[];
  onMediaChange: (next: MediaRow[]) => void;
}) {
  const { definition } = draft;
  const openItem = draft.itemRows.find((i) => i.id === openItemId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const setItems = (itemRows: DraftSection["itemRows"]) => onPatch({ itemRows });

  // Drilled into a single entry — show only its fields, with a way back.
  if (openItem) {
    const index = draft.itemRows.findIndex((i) => i.id === openItem.id);
    return (
      <div className="p-3">
        <button
          type="button"
          onClick={() => onOpenItem(null)}
          className="mb-3 flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronRight className="h-3 w-3 rotate-180" />
          {definition.label}
        </button>

        <div className="space-y-4">
          {definition.itemFields.map((field) => (
            <FieldInput
              key={field.key}
              field={field}
              value={openItem.data[field.key]}
              onChange={(value) => {
                if (!isItemValue(value)) return;
                setItems(
                  draft.itemRows.map((row, i) =>
                    i === index ? { ...row, data: { ...row.data, [field.key]: value } } : row,
                  ),
                );
              }}
            />
          ))}

          <Button
            variant="ghost"
            size="sm"
            className="w-full text-muted-foreground hover:text-destructive"
            onClick={() => {
              setItems(draft.itemRows.filter((i) => i.id !== openItem.id));
              onOpenItem(null);
            }}
          >
            <Trash2 />
            Remove {definition.itemLabel?.toLowerCase()}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-3">
      <div>
        <h2 className="text-sm font-medium">{definition.label}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{definition.description}</p>
      </div>

      {definition.managedNote ? (
        <p className="rounded-md border border-border bg-secondary/40 p-2.5 text-xs text-muted-foreground">
          {definition.managedNote}
        </p>
      ) : null}

      {draft.heading ? (
        <div className="space-y-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Heading
          </p>
          <HeadingFields heading={draft.heading} onChange={(heading) => onPatch({ heading })} />
        </div>
      ) : null}

      {definition.settingsFields.length ? (
        <div className="space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Content
          </p>
          {definition.settingsFields.map((field) => (
            <FieldInput
              key={field.key}
              field={field}
              value={draft.settings[field.key]}
              onChange={(value) => onPatch({ settings: { ...draft.settings, [field.key]: value } })}
            />
          ))}
        </div>
      ) : null}

      {draft.key === "work" ? (
        <ProjectCards
          projects={projects}
          openId={openItemId}
          onOpen={onOpenItem}
          onChange={onProjectsChange}
          onRemoved={onProjectRemoved}
          allMedia={allMedia}
          onMediaChange={onMediaChange}
        />
      ) : null}

      {definition.itemLabel ? (
        <div className="space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {definition.itemLabel}s
          </p>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            onDragEnd={({ active, over }) => {
              if (!over || active.id === over.id) return;
              setItems(
                arrayMove(
                  draft.itemRows,
                  draft.itemRows.findIndex((i) => i.id === active.id),
                  draft.itemRows.findIndex((i) => i.id === over.id),
                ),
              );
            }}
          >
            <SortableContext
              items={draft.itemRows.map((i) => i.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-0.5">
                {draft.itemRows.map((item) => (
                  <ItemRow
                    key={item.id}
                    id={item.id}
                    label={itemTitle(item.data, definition.itemFields)}
                    onOpen={() => onOpenItem(item.id)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => {
              const blank: ItemData = {};
              for (const field of definition.itemFields) {
                blank[field.key] = field.type === "list" ? [] : "";
              }
              const id = `new-${crypto.randomUUID()}`;
              setItems([...draft.itemRows, { id, data: blank }]);
              onOpenItem(id);
            }}
          >
            <Plus />
            Add {definition.itemLabel.toLowerCase()}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Project cards for the Work section.
 *
 * Kept to the fields the grid actually shows. Long-form description, extra
 * media and links stay on the full project page, which is a link away.
 */
function ProjectCards({
  projects,
  openId,
  onOpen,
  onChange,
  onRemoved,
  allMedia,
  onMediaChange,
}: {
  projects: ProjectRow[];
  openId: string | null;
  onOpen: (id: string | null) => void;
  onChange: (next: ProjectRow[]) => void;
  onRemoved: (id: string) => void;
  allMedia: MediaRow[];
  onMediaChange: (next: MediaRow[]) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const open = projects.find((p) => p.id === openId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const patch = (id: string, changes: Partial<ProjectRow>) =>
    onChange(projects.map((p) => (p.id === id ? { ...p, ...changes } : p)));

  if (open) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onOpen(null)}
          className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronRight className="h-3 w-3 rotate-180" />
          Work
        </button>

        <div className="space-y-1.5">
          <Label className="text-xs">Cover image</Label>
          <div className="overflow-hidden rounded-md border border-border bg-secondary">
            <ProjectImage
              src={open.cover_url || "/projects/placeholder.svg"}
              alt={open.title}
              className="aspect-[16/10] w-full object-cover object-top"
            />
          </div>
          <label className="mt-1 block">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploading(true);
                try {
                  const url = await uploadFile(file, "covers");
                  patch(open.id, { cover_url: url });
                } catch (error) {
                  toast.error("Upload failed", { description: (error as Error).message });
                } finally {
                  setUploading(false);
                  e.target.value = "";
                }
              }}
            />
            <span className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border text-xs transition-colors hover:bg-secondary">
              {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
              {uploading ? "Uploading…" : "Replace image"}
            </span>
          </label>
        </div>

        <Labelled label="Title">
          <Input value={open.title} onChange={(e) => patch(open.id, { title: e.target.value })} />
        </Labelled>
        <Labelled label="Role">
          <Input
            value={open.role ?? ""}
            onChange={(e) => patch(open.id, { role: e.target.value })}
          />
        </Labelled>
        <Labelled label="Short description" help="The text on the card.">
          <Textarea
            rows={3}
            value={open.blurb ?? ""}
            onChange={(e) => patch(open.id, { blurb: e.target.value })}
          />
        </Labelled>

        <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
          <span className="text-xs">Show on site</span>
          <Switch
            checked={open.is_published}
            onCheckedChange={(next) => patch(open.id, { is_published: next })}
            aria-label="Show on site"
          />
        </div>

        <MediaManager
          projectId={open.id}
          title={open.title}
          allMedia={allMedia}
          onChange={onMediaChange}
        />

        <Button variant="outline" size="sm" className="w-full" asChild>
          <Link to="/admin/projects/$id" params={{ id: open.id }}>
            Edit full details
          </Link>
        </Button>

        <Button
          variant="ghost"
          size="sm"
          className="w-full text-muted-foreground hover:text-destructive"
          onClick={() => {
            if (!confirm(`Delete “${open.title}”? This cannot be undone.`)) return;
            onChange(projects.filter((p) => p.id !== open.id));
            onRemoved(open.id);
            onOpen(null);
          }}
        >
          <Trash2 />
          Delete project
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        Projects
      </p>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        onDragEnd={({ active, over }) => {
          if (!over || active.id === over.id) return;
          onChange(
            arrayMove(
              projects,
              projects.findIndex((p) => p.id === active.id),
              projects.findIndex((p) => p.id === over.id),
            ),
          );
        }}
      >
        <SortableContext items={projects.map((p) => p.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-0.5">
            {projects.map((project) => (
              <ItemRow
                key={project.id}
                id={project.id}
                label={project.title || "Untitled"}
                muted={!project.is_published}
                onOpen={() => onOpen(project.id)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <Button
        variant="outline"
        size="sm"
        className="w-full"
        onClick={async () => {
          try {
            // Created immediately so it has a real id for uploads to attach to.
            const row = await createProject();
            onChange([...projects, row]);
            onOpen(row.id);
          } catch (e) {
            toast.error("Couldn't add project", { description: (e as Error).message });
          }
        }}
      >
        <Plus />
        Add project
      </Button>
    </div>
  );
}

/**
 * The screenshots and videos shown inside a project's pop-up.
 *
 * These write straight through rather than joining the editor's working copy:
 * an upload has to land in storage before it can be shown at all, so there's
 * no meaningful draft state to hold.
 */
function MediaManager({
  projectId,
  title,
  allMedia,
  onChange,
}: {
  projectId: string;
  title: string;
  allMedia: MediaRow[];
  onChange: (next: MediaRow[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const media = allMedia
    .filter((m) => m.project_id === projectId)
    .sort((a, b) => a.position - b.position);
  const nextPosition = () => (media.length ? Math.max(...media.map((m) => m.position)) + 1 : 0);

  const upload = async (file: File, kind: "image" | "video") => {
    setBusy(true);
    try {
      const src = await uploadFile(file, kind === "video" ? "videos" : "shots");
      const row = await addMedia(projectId, {
        kind,
        src,
        caption: null,
        poster: null,
        position: nextPosition(),
      });
      onChange([...allMedia, row]);
      toast.success(kind === "video" ? "Video added" : "Image added");
    } catch (e) {
      toast.error("Upload failed", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const addEmbed = async () => {
    const trimmed = url.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      const row = await addMedia(projectId, {
        kind: "video",
        src: trimmed,
        caption: null,
        poster: null,
        position: nextPosition(),
      });
      onChange([...allMedia, row]);
      setUrl("");
      toast.success("Video added");
    } catch (e) {
      toast.error("Couldn't add that link", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const updateItem = (id: string, patch: Partial<MediaRow>) => {
    onChange(allMedia.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    updateMedia(id, patch).catch((e) => {
      toast.error("Couldn't update media details", { description: (e as Error).message });
    });
  };

  const remove = async (row: MediaRow) => {
    const snapshot = allMedia;
    onChange(allMedia.filter((r) => r.id !== row.id));
    try {
      await deleteMedia(row.id);
    } catch (e) {
      onChange(snapshot);
      toast.error("Couldn't remove", { description: (e as Error).message });
    }
  };

  return (
    <div className="space-y-2">
      <Label className="text-xs">Gallery</Label>
      <p className="text-[11px] text-muted-foreground">
        Shown inside the pop-up when someone opens “{title || "this project"}”.
      </p>

      {media.length > 0 && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis, restrictToParentElement]}
          onDragEnd={({ active, over }) => {
            if (!over || active.id === over.id) return;
            const ordered = arrayMove(
              media,
              media.findIndex((m) => m.id === active.id),
              media.findIndex((m) => m.id === over.id),
            );
            const others = allMedia.filter((m) => m.project_id !== projectId);
            onChange([...others, ...ordered.map((m, i) => ({ ...m, position: i }))]);
            reorderMedia(ordered.map((m) => m.id)).catch((e) =>
              toast.error("Couldn't save the new order", { description: e.message }),
            );
          }}
        >
          <SortableContext items={media.map((m) => m.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-2">
              {media.map((row) => (
                <GalleryRow
                  key={row.id}
                  media={row}
                  onRemove={() => remove(row)}
                  onUpdate={(patch) => updateItem(row.id, patch)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        <UploadButton
          accept="image/*"
          label="Add image"
          busy={busy}
          onFile={(f) => upload(f, "image")}
        />
        <UploadButton
          accept="video/*"
          label="Add video"
          busy={busy}
          onFile={(f) => upload(f, "video")}
        />
      </div>

      <div className="flex gap-1.5">
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Paste a YouTube or Loom link"
          className="h-8 text-xs"
        />
        <Button size="sm" variant="outline" onClick={addEmbed} disabled={busy || !url.trim()}>
          Add
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Uploading a large video eats your storage quota — a YouTube or Loom link streams for free.
      </p>
    </div>
  );
}

function GalleryRow({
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
      className={`group space-y-2 rounded border border-border bg-card/60 p-2 ${
        isDragging ? "relative z-10 bg-card shadow-lg" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Reorder"
          className="cursor-grab touch-none text-muted-foreground transition-colors hover:text-foreground active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        <div className="h-8 w-11 shrink-0 overflow-hidden rounded bg-secondary">
          {media.kind === "video" ? (
            <div className="grid h-full w-full place-items-center">
              <Film className="h-3 w-3 text-muted-foreground" />
            </div>
          ) : (
            <ProjectImage
              src={media.src}
              alt=""
              className="h-full w-full object-cover object-top"
            />
          )}
        </div>

        <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted-foreground">
          {media.kind === "video" ? "Video" : "Image"}
        </span>

        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove"
          className="text-muted-foreground transition-colors hover:text-destructive"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      <div className="space-y-1 pt-0.5">
        <Input
          value={media.headline ?? ""}
          placeholder="Optional headline"
          onChange={(e) => onUpdate({ headline: e.target.value })}
          className="h-7 text-xs font-medium"
        />
        <Textarea
          value={media.description ?? ""}
          placeholder="Optional description / details"
          rows={2}
          onChange={(e) => onUpdate({ description: e.target.value })}
          className="min-h-[44px] text-xs leading-relaxed"
        />
      </div>
    </li>
  );
}

function UploadButton({
  accept,
  label,
  busy,
  onFile,
}: {
  accept: string;
  label: string;
  busy: boolean;
  onFile: (file: File) => void;
}) {
  return (
    <label className="block">
      <input
        type="file"
        accept={accept}
        className="hidden"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
      <span className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border text-xs transition-colors hover:bg-secondary">
        {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
        {label}
      </span>
    </label>
  );
}

function itemTitle(data: ItemData, fields: Field[]): string {
  const first = fields.find((f) => f.type === "text");
  const value = first ? data[first.key] : "";
  return (typeof value === "string" && value.trim()) || "Untitled";
}

function ItemRow({
  id,
  label,
  onOpen,
  muted = false,
}: {
  id: string;
  label: string;
  onOpen: () => void;
  muted?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group flex items-center gap-1 rounded-md px-1.5 py-1.5 text-sm transition-colors hover:bg-secondary/60 ${
        isDragging ? "relative z-10 shadow-lg" : ""
      } ${muted ? "opacity-50" : ""}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${label}`}
        className="cursor-grab touch-none text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <button type="button" onClick={onOpen} className="flex-1 truncate text-left">
        {label}
      </button>
      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
    </div>
  );
}

function HeadingFields({
  heading,
  onChange,
}: {
  heading: Heading;
  onChange: (heading: Heading) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Labelled label="Number">
          <Input
            value={heading.num}
            onChange={(e) => onChange({ ...heading, num: e.target.value })}
          />
        </Labelled>
        <Labelled label="Tag">
          <Input
            value={heading.tag}
            onChange={(e) => onChange({ ...heading, tag: e.target.value })}
          />
        </Labelled>
      </div>
      <Labelled label="Title">
        <Input
          value={heading.title}
          onChange={(e) => onChange({ ...heading, title: e.target.value })}
        />
      </Labelled>
      <Labelled label="Italic ending">
        <Input
          value={heading.italic}
          onChange={(e) => onChange({ ...heading, italic: e.target.value })}
        />
      </Labelled>
    </div>
  );
}

function isItemValue(value: SettingValue): value is string | string[] {
  return typeof value === "string" || (Array.isArray(value) && value.every((entry) => typeof entry === "string"));
}

function asPhrases(value: SettingValue | undefined): HeroPhrase[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (entry): entry is HeroPhrase =>
      !!entry &&
      typeof entry === "object" &&
      typeof entry.accent === "string" &&
      typeof entry.word === "string",
  );
}

function PhrasesInput({
  label,
  help,
  value,
  onChange,
}: {
  label: string;
  help?: string;
  value: HeroPhrase[];
  onChange: (value: HeroPhrase[]) => void;
}) {
  const update = (index: number, patch: Partial<HeroPhrase>) =>
    onChange(value.map((phrase, i) => (i === index ? { ...phrase, ...patch } : phrase)));

  const move = (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= value.length) return;
    const copy = [...value];
    const [phrase] = copy.splice(index, 1);
    copy.splice(next, 0, phrase);
    onChange(copy);
  };

  return (
    <Labelled label={label} help={help}>
      <div className="space-y-2">
        {value.map((phrase, index) => (
          <div key={index} className="space-y-1.5 rounded-md border border-border p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Phrase {index + 1}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="px-1 text-[10px] text-muted-foreground hover:text-foreground disabled:opacity-40"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  Up
                </button>
                <button
                  type="button"
                  className="px-1 text-[10px] text-muted-foreground hover:text-foreground disabled:opacity-40"
                  disabled={index === value.length - 1}
                  onClick={() => move(index, 1)}
                >
                  Down
                </button>
                <button
                  type="button"
                  className="px-1 text-muted-foreground hover:text-destructive"
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                  aria-label={`Remove phrase ${index + 1}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <Input
              value={phrase.accent}
              placeholder="Accent, e.g. high-converting"
              onChange={(e) => update(index, { accent: e.target.value })}
            />
            <Input
              value={phrase.word}
              placeholder="Typing word, e.g. Shopify Stores"
              onChange={(e) => update(index, { word: e.target.value })}
            />
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => onChange([...value, { accent: "", word: "" }])}
        >
          <Plus />
          Add phrase
        </Button>
      </div>
    </Labelled>
  );
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: SettingValue | undefined;
  onChange: (value: SettingValue) => void;
}) {
  if (field.type === "list") {
    const lines = Array.isArray(value) && value.every((entry) => typeof entry === "string") ? value : [];
    return (
      <Labelled label={field.label} help={field.help ?? "One per line."}>
        <Textarea
          rows={Math.max(3, lines.length + 1)}
          value={lines.join("\n")}
          onChange={(e) =>
            onChange(
              e.target.value
                .split("\n")
                .map((l) => l.trim())
                .filter(Boolean),
            )
          }
        />
      </Labelled>
    );
  }

  if (field.type === "phrases") {
    return (
      <PhrasesInput
        label={field.label}
        help={field.help}
        value={asPhrases(value)}
        onChange={onChange}
      />
    );
  }

  const stringValue = typeof value === "string" ? value : "";

  if (field.type === "richtext") {
    return (
      <Labelled label={field.label} help={field.help}>
        <RichTextEditor
          value={stringValue}
          onChange={onChange}
          placeholder={`Write your ${field.label.toLowerCase()}…`}
        />
      </Labelled>
    );
  }

  if (field.type === "textarea") {
    return (
      <Labelled label={field.label} help={field.help}>
        <Textarea rows={4} value={stringValue} onChange={(e) => onChange(e.target.value)} />
      </Labelled>
    );
  }

  if (field.type === "number") {
    return (
      <Labelled label={field.label} help={field.help}>
        <Input
          type="number"
          min={field.min}
          max={field.max}
          value={stringValue}
          onChange={(e) => onChange(e.target.value)}
        />
      </Labelled>
    );
  }

  if (field.type === "select" && field.options) {
    return (
      <Labelled label={field.label} help={field.help}>
        <select
          value={stringValue || field.options[0]?.value || ""}
          onChange={(e) => onChange(e.target.value)}
          className="flex h-9 w-full rounded-md border border-border bg-card px-3 py-1 text-xs shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lime text-foreground"
        >
          {field.options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-background text-foreground">
              {opt.label}
            </option>
          ))}
        </select>
      </Labelled>
    );
  }

  if (field.type === "boolean") {
    const isChecked = stringValue === "true" || stringValue === "1";
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
        <div className="space-y-0.5">
          <Label className="text-xs font-medium cursor-pointer">{field.label}</Label>
          {field.help ? <p className="text-[11px] text-muted-foreground">{field.help}</p> : null}
        </div>
        <Switch
          checked={isChecked}
          onCheckedChange={(checked) => onChange(checked ? "true" : "false")}
        />
      </div>
    );
  }

  if (field.type === "file") {
    return (
      <FileInputField
        field={field}
        value={stringValue}
        onChange={(url) => onChange(url)}
      />
    );
  }

  return (
    <Labelled label={field.label} help={field.help}>
      <Input value={stringValue} onChange={(e) => onChange(e.target.value)} />
    </Labelled>
  );
}

function FileInputField({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: string;
  onChange: (url: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const folder = field.accept?.includes("pdf") ? "certifications" : "profile";
      const url = await uploadFile(file, folder);
      onChange(url);
      toast.success("File uploaded successfully");
    } catch (err) {
      toast.error("Upload failed", { description: (err as Error).message });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const isImage = value && (/\.(jpg|jpeg|png|webp|svg|gif|avif)(\?.*)?$/i.test(value) || value.includes("supabase.co/storage") || value.startsWith("data:image/"));
  const isPdf = value && /\.pdf(\?.*)?$/i.test(value);
  const isWebUrl = Boolean(value && !isImage && !isPdf && /^https?:\/\//i.test(value));

  return (
    <Labelled label={field.label} help={field.help}>
      <div className="space-y-2">
        {value ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card/60 p-2.5">
              <div className="flex min-w-0 items-center gap-2">
                {isImage ? (
                  <img
                    src={value}
                    alt="Preview"
                    className="h-8 w-8 rounded border border-border object-cover"
                  />
                ) : (
                  <div className="grid h-8 w-8 place-items-center rounded bg-secondary text-lime">
                    <FileText className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-foreground">
                    {isImage ? (value.split("/").pop() || "Uploaded Image") : isPdf ? (value.split("/").pop() || "PDF Document") : "Web link"}
                  </p>
                  <a
                    href={value}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 text-[11px] text-lime hover:underline"
                  >
                    {isPdf ? "Open PDF" : isImage ? "View image" : "Open link"} <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => inputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : "Upload Image"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                  onClick={() => onChange("")}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {isWebUrl && (
              <p className="rounded-md border border-amber-500/20 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
                💡 <strong>Note:</strong> Webpage link detected. To display a cover photo, click <strong>Upload Image</strong> and upload an image file (PNG / JPG).
              </p>
            )}
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex h-9 w-full items-center justify-center gap-2 border-dashed text-xs"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" />
                Upload Image or PDF
              </>
            )}
          </Button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept={field.accept || "image/*,application/pdf"}
          className="hidden"
          onChange={handleFile}
        />

        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Or paste direct image / PDF URL (e.g. https://.../cert.png)"
          className="h-7 text-[11px] font-mono text-muted-foreground"
        />
      </div>
    </Labelled>
  );
}

function Labelled({
  label,
  help,
  children,
}: {
  label: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
      {help ? <p className="text-[11px] text-muted-foreground">{help}</p> : null}
    </div>
  );
}
