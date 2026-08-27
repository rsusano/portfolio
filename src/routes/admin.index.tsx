import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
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
import { GripVertical, Loader2, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createProject,
  deleteProject,
  fetchAllProjects,
  reorderProjects,
  updateProject,
  type ProjectRow,
} from "@/lib/projects-api";
import { ProjectImage } from "@/components/portfolio/ProjectImage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/admin/")({
  component: AdminProjects,
});

function AdminProjects() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    fetchAllProjects()
      .then(setRows)
      .catch((e) => toast.error("Couldn't load projects", { description: e.message }))
      .finally(() => setLoading(false));
  }, []);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(
      rows,
      rows.findIndex((r) => r.id === active.id),
      rows.findIndex((r) => r.id === over.id),
    );
    // Optimistic: the table settles into the new order before the write lands.
    setRows(next);
    reorderProjects(next.map((r) => r.id)).catch((e) =>
      toast.error("Couldn't save the new order", { description: e.message }),
    );
  };

  const togglePublished = async (row: ProjectRow, next: boolean) => {
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, is_published: next } : r)));
    try {
      await updateProject(row.id, { is_published: next });
      toast.success(next ? `“${row.title}” is live` : `“${row.title}” moved to draft`);
    } catch (e) {
      setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, is_published: !next } : r)));
      toast.error("Couldn't update", { description: (e as Error).message });
    }
  };

  const remove = async (row: ProjectRow) => {
    if (!confirm(`Delete “${row.title}”? This cannot be undone.`)) return;
    const snapshot = rows;
    setRows((rs) => rs.filter((r) => r.id !== row.id));
    try {
      await deleteProject(row.id);
      toast.success("Project deleted");
    } catch (e) {
      setRows(snapshot);
      toast.error("Couldn't delete", { description: (e as Error).message });
    }
  };

  const add = async () => {
    try {
      const row = await createProject();
      navigate({ to: "/admin/projects/$id", params: { id: row.id } });
    } catch (e) {
      toast.error("Couldn't create project", { description: (e as Error).message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} {rows.length === 1 ? "project" : "projects"} · drag to reorder how clients
            see them
          </p>
        </div>
        <Button onClick={add}>
          <Plus />
          Add project
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No projects yet</CardTitle>
            <CardDescription>
              Add your first work sample and it'll appear on your portfolio.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={add}>
              <Plus />
              Add project
            </Button>
          </CardContent>
        </Card>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis, restrictToParentElement]}
          onDragEnd={onDragEnd}
        >
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10" />
                  <TableHead className="w-[92px]">Cover</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead className="hidden md:table-cell">Role</TableHead>
                  <TableHead className="w-[110px]">Status</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
                <TableBody>
                  {rows.map((row) => (
                    <SortableRow
                      key={row.id}
                      row={row}
                      onToggle={(next) => togglePublished(row, next)}
                      onDelete={() => remove(row)}
                    />
                  ))}
                </TableBody>
              </SortableContext>
            </Table>
          </Card>
        </DndContext>
      )}
    </div>
  );
}

function SortableRow({
  row,
  onToggle,
  onDelete,
}: {
  row: ProjectRow;
  onToggle: (next: boolean) => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
  });

  return (
    <TableRow
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "relative z-10 bg-secondary" : undefined}
    >
      <TableCell>
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${row.title}`}
          className="cursor-grab touch-none text-muted-foreground transition-colors hover:text-foreground active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </TableCell>

      <TableCell>
        <div className="h-11 w-[72px] overflow-hidden rounded-md border border-border bg-secondary">
          <ProjectImage
            src={row.cover_url || "/projects/placeholder.svg"}
            alt={row.title}
            className="h-full w-full object-cover object-top"
          />
        </div>
      </TableCell>

      <TableCell className="max-w-[280px]">
        <Link
          to="/admin/projects/$id"
          params={{ id: row.id }}
          className="block truncate font-medium hover:underline"
        >
          {row.title}
        </Link>
        <span className="block truncate font-mono text-xs text-muted-foreground">/{row.slug}</span>
      </TableCell>

      <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
        {row.role || "—"}
      </TableCell>

      <TableCell>
        <div className="flex items-center gap-2">
          <Switch
            checked={row.is_published}
            onCheckedChange={onToggle}
            aria-label={row.is_published ? "Unpublish" : "Publish"}
          />
          <Badge variant={row.is_published ? "secondary" : "outline"}>
            {row.is_published ? "Live" : "Draft"}
          </Badge>
        </div>
      </TableCell>

      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Actions for ${row.title}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link to="/admin/projects/$id" params={{ id: row.id }}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onDelete}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}
