import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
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
import { ArrowLeft, GripVertical, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  addSectionItem,
  deleteSectionItem,
  fetchSectionItems,
  fetchSectionsForAdmin,
  reorderSectionItems,
  updateSection,
  updateSectionItem,
  type SectionItemRow,
} from "@/lib/content-api";
import { getDefinition, type Field, type Heading, type ItemData } from "@/data/site-content";
import { richTextToPlain } from "@/lib/rich-text";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichTextEditor } from "@/components/ui/rich-text";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/admin/content/$key")({
  component: SectionEditor,
});

function SectionEditor() {
  const { key } = Route.useParams();
  const navigate = useNavigate();
  const definition = getDefinition(key);

  const [heading, setHeading] = useState<Heading | null>(null);
  const [settings, setSettings] = useState<Record<string, string | string[]>>({});
  const [items, setItems] = useState<SectionItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (!definition) return;
    Promise.all([fetchSectionsForAdmin(), fetchSectionItems(key)])
      .then(([sections, rows]) => {
        const section = sections.find((s) => s.key === key);
        setHeading(section?.heading ?? definition.heading);
        setSettings(section?.settings ?? definition.settings);
        setItems(rows);
      })
      .catch((e) => toast.error("Couldn't load this section", { description: e.message }))
      .finally(() => setLoading(false));
  }, [key, definition]);

  const save = async () => {
    setSaving(true);
    try {
      await updateSection(key, { heading, settings });
      setDirty(false);
      toast.success("Saved — your homepage is updated");
    } catch (e) {
      toast.error("Couldn't save", { description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const saveItem = useCallback(async (id: string, data: ItemData) => {
    try {
      await updateSectionItem(id, data);
    } catch (e) {
      toast.error("Couldn't save that entry", { description: (e as Error).message });
    }
  }, []);

  const addItem = async () => {
    try {
      const row = await addSectionItem(key);
      setItems((rs) => [...rs, row]);
    } catch (e) {
      toast.error("Couldn't add", { description: (e as Error).message });
    }
  };

  const removeItem = async (row: SectionItemRow) => {
    if (!confirm("Delete this entry? This cannot be undone.")) return;
    const snapshot = items;
    setItems((rs) => rs.filter((r) => r.id !== row.id));
    try {
      await deleteSectionItem(row.id);
      toast.success("Deleted");
    } catch (e) {
      setItems(snapshot);
      toast.error("Couldn't delete", { description: (e as Error).message });
    }
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(
      items,
      items.findIndex((r) => r.id === active.id),
      items.findIndex((r) => r.id === over.id),
    );
    setItems(next);
    reorderSectionItems(next.map((r) => r.id)).catch((e) =>
      toast.error("Couldn't save the new order", { description: e.message }),
    );
  };

  if (!definition) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Section not found</CardTitle>
          <CardDescription>“{key}” isn't a section on your homepage.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => navigate({ to: "/admin/content" })}>Back to homepage</Button>
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Button variant="ghost" size="sm" asChild className="-ml-2 mb-1">
            <Link to="/admin/content">
              <ArrowLeft />
              Homepage
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">{definition.label}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{definition.description}</p>
        </div>
        <Button onClick={save} disabled={saving || !dirty}>
          {saving ? <Loader2 className="animate-spin" /> : null}
          {dirty ? "Save changes" : "Saved"}
        </Button>
      </div>

      {definition.managedNote ? (
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">
            {definition.managedNote}
          </CardContent>
        </Card>
      ) : null}

      {heading ? (
        <Card>
          <CardHeader>
            <CardTitle>Section heading</CardTitle>
            <CardDescription>The number, tag and title shown above this section.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FieldRow label="Number" help="Shown small, e.g. 03.">
              <Input
                value={heading.num}
                onChange={(e) => {
                  setHeading({ ...heading, num: e.target.value });
                  setDirty(true);
                }}
              />
            </FieldRow>
            <FieldRow label="Tag" help="Rendered as {% tag %}.">
              <Input
                value={heading.tag}
                onChange={(e) => {
                  setHeading({ ...heading, tag: e.target.value });
                  setDirty(true);
                }}
              />
            </FieldRow>
            <FieldRow label="Title">
              <Input
                value={heading.title}
                onChange={(e) => {
                  setHeading({ ...heading, title: e.target.value });
                  setDirty(true);
                }}
              />
            </FieldRow>
            <FieldRow label="Italic ending" help="Shown in the italic display font.">
              <Input
                value={heading.italic}
                onChange={(e) => {
                  setHeading({ ...heading, italic: e.target.value });
                  setDirty(true);
                }}
              />
            </FieldRow>
          </CardContent>
        </Card>
      ) : null}

      {definition.settingsFields.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Content</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {definition.settingsFields.map((field) => (
              <FieldInput
                key={field.key}
                field={field}
                value={settings[field.key]}
                onChange={(value) => {
                  setSettings((s) => ({ ...s, [field.key]: value }));
                  setDirty(true);
                }}
              />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {definition.itemLabel ? (
        <div className="space-y-3">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">{definition.itemLabel}s</h2>
              <p className="text-sm text-muted-foreground">
                {items.length} total · drag to reorder · changes save as you type
              </p>
            </div>
            <Button variant="outline" onClick={addItem}>
              <Plus />
              Add {definition.itemLabel.toLowerCase()}
            </Button>
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            onDragEnd={onDragEnd}
          >
            <SortableContext items={items.map((r) => r.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-3">
                {items.map((row) => (
                  <SortableItem
                    key={row.id}
                    row={row}
                    fields={definition.itemFields}
                    onSave={saveItem}
                    onDelete={() => removeItem(row)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {items.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Nothing here yet. Add your first {definition.itemLabel.toLowerCase()}.
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SortableItem({
  row,
  fields,
  onSave,
  onDelete,
}: {
  row: SectionItemRow;
  fields: Field[];
  onSave: (id: string, data: ItemData) => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
  });
  const [data, setData] = useState<ItemData>(row.data);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const update = (key: string, value: string | string[]) => {
    const next = { ...data, [key]: value };
    setData(next);
    // Wait for a pause in typing so a sentence isn't one write per character.
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onSave(row.id, next), 600);
  };

  // The first text field doubles as the collapsed card's title.
  const titleField = fields.find((f) => f.type === "text");
  const title = titleField ? String(data[titleField.key] || "") : "";

  return (
    <Card
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "relative z-10 shadow-lg" : undefined}
    >
      <CardHeader className="flex-row items-center gap-3 space-y-0 pb-3">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Reorder"
          className="cursor-grab touch-none text-muted-foreground transition-colors hover:text-foreground active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <CardTitle className="flex-1 truncate text-base">{title || "Untitled"}</CardTitle>
        <Button
          variant="ghost"
          size="icon"
          onClick={onDelete}
          aria-label="Delete entry"
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 />
        </Button>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.key} className={field.type === "text" ? "" : "sm:col-span-2"}>
            <FieldInput
              field={field}
              value={data[field.key]}
              onChange={(value) => update(field.key, value)}
            />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/** Renders the right control for a field descriptor. */
function FieldInput({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
}) {
  if (field.type === "list") {
    const lines = Array.isArray(value) ? value : [];
    return (
      <FieldRow label={field.label} help={field.help ?? "One per line."}>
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
      </FieldRow>
    );
  }

  const stringValue = typeof value === "string" ? value : "";

  if (field.type === "richtext") {
    return (
      <FieldRow label={field.label} help={field.help}>
        <RichTextEditor
          value={stringValue}
          onChange={onChange}
          placeholder={`Write your ${field.label.toLowerCase()}…`}
        />
        <p className="mt-1 text-[11px] text-muted-foreground">
          {richTextToPlain(stringValue).length} characters
        </p>
      </FieldRow>
    );
  }

  if (field.type === "textarea") {
    return (
      <FieldRow label={field.label} help={field.help}>
        <Textarea rows={3} value={stringValue} onChange={(e) => onChange(e.target.value)} />
      </FieldRow>
    );
  }

  return (
    <FieldRow label={field.label} help={field.help}>
      <Input value={stringValue} onChange={(e) => onChange(e.target.value)} />
    </FieldRow>
  );
}

function FieldRow({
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
      <Label>{label}</Label>
      {children}
      {help ? <p className="text-[11px] text-muted-foreground">{help}</p> : null}
    </div>
  );
}
