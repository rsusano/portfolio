import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
import { Eye, EyeOff, GripVertical, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import {
  fetchSectionsForAdmin,
  reorderSections,
  seedSections,
  updateSection,
  type ResolvedSection,
} from "@/lib/content-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/admin/content/")({
  component: ContentSections,
});

function ContentSections() {
  const [rows, setRows] = useState<ResolvedSection[]>([]);
  const [loading, setLoading] = useState(true);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    // Copies the current homepage copy into the database on first visit, so
    // there's always something to edit rather than a blank slate.
    seedSections()
      .then(fetchSectionsForAdmin)
      .then(setRows)
      .catch((e) => toast.error("Couldn't load sections", { description: e.message }))
      .finally(() => setLoading(false));
  }, []);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(
      rows,
      rows.findIndex((r) => r.key === active.id),
      rows.findIndex((r) => r.key === over.id),
    );
    setRows(next);
    reorderSections(next.map((r) => r.key)).catch((e) =>
      toast.error("Couldn't save the new order", { description: e.message }),
    );
  };

  const toggle = async (row: ResolvedSection, next: boolean) => {
    setRows((rs) => rs.map((r) => (r.key === row.key ? { ...r, isVisible: next } : r)));
    try {
      await updateSection(row.key, { is_visible: next });
      toast.success(next ? `${row.definition.label} is showing` : `${row.definition.label} hidden`);
    } catch (e) {
      setRows((rs) => rs.map((r) => (r.key === row.key ? { ...r, isVisible: !next } : r)));
      toast.error("Couldn't update", { description: (e as Error).message });
    }
  };

  const visible = rows.filter((r) => r.isVisible).length;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Homepage</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {visible} of {rows.length} sections showing · drag to reorder the page
          </p>
        </div>
        <Button variant="outline" asChild>
          <a href="/" target="_blank" rel="noreferrer">
            View site
          </a>
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis, restrictToParentElement]}
          onDragEnd={onDragEnd}
        >
          <SortableContext items={rows.map((r) => r.key)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {rows.map((row) => (
                <SortableSection key={row.key} row={row} onToggle={(next) => toggle(row, next)} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

function SortableSection({
  row,
  onToggle,
}: {
  row: ResolvedSection;
  onToggle: (next: boolean) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.key,
  });

  const count = row.items.length;
  const managed = Boolean(row.definition.managedNote);

  return (
    <Card
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-4 p-4 ${isDragging ? "relative z-10 shadow-lg" : ""} ${
        row.isVisible ? "" : "opacity-60"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${row.definition.label}`}
        className="cursor-grab touch-none text-muted-foreground transition-colors hover:text-foreground active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link
            to="/admin/content/$key"
            params={{ key: row.key }}
            className="font-medium hover:underline"
          >
            {row.definition.label}
          </Link>
          {managed ? <Badge variant="outline">Managed elsewhere</Badge> : null}
          {!managed && count > 0 ? (
            <Badge variant="secondary">
              {count} {count === 1 ? row.definition.itemLabel : `${row.definition.itemLabel}s`}
            </Badge>
          ) : null}
        </div>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {row.definition.description}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          {row.isVisible ? (
            <Eye className="h-4 w-4 text-muted-foreground" />
          ) : (
            <EyeOff className="h-4 w-4 text-muted-foreground" />
          )}
          <Switch
            checked={row.isVisible}
            onCheckedChange={onToggle}
            aria-label={
              row.isVisible ? `Hide ${row.definition.label}` : `Show ${row.definition.label}`
            }
          />
        </div>
        <Button variant="ghost" size="icon" asChild>
          <Link
            to="/admin/content/$key"
            params={{ key: row.key }}
            aria-label={`Edit ${row.definition.label}`}
          >
            <Pencil />
          </Link>
        </Button>
      </div>
    </Card>
  );
}
