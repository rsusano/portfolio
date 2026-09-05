import { createFileRoute } from "@tanstack/react-router";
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
import {
  Award,
  ExternalLink,
  FileText,
  GripVertical,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchSectionItems,
  reorderSectionItems,
  seedSections,
  updateSectionItem,
  deleteSectionItem,
  type SectionItemRow,
} from "@/lib/content-api";
import { uploadFile } from "@/lib/projects-api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { getSupabase } from "@/lib/supabase";

export const Route = createFileRoute("/admin/certifications")({
  component: AdminCertifications,
});

type CertFormData = {
  title: string;
  provider: string;
  issueDate: string;
  published: boolean;
  showCoverImage: boolean;
  credentialUrl: string;
  fileUrl: string;
  coverUrl: string;
  description: string;
};

const BLANK_FORM: CertFormData = {
  title: "",
  provider: "",
  issueDate: "",
  published: true,
  showCoverImage: true,
  credentialUrl: "",
  fileUrl: "",
  coverUrl: "",
  description: "",
};

function AdminCertifications() {
  const [rows, setRows] = useState<SectionItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingItem, setEditingItem] = useState<{ id: string | null; data: CertFormData } | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const load = async () => {
    try {
      await seedSections();
      const items = await fetchSectionItems("certifications");
      setRows(items);
    } catch (e) {
      toast.error("Couldn't load certifications", { description: (e as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(
      rows,
      rows.findIndex((r) => r.id === active.id),
      rows.findIndex((r) => r.id === over.id),
    );
    setRows(next);
    reorderSectionItems(next.map((r) => r.id)).catch((e) =>
      toast.error("Couldn't save order", { description: (e as Error).message }),
    );
  };

  const remove = async (row: SectionItemRow) => {
    const title = (row.data.title as string) || "this certification";
    if (!confirm(`Delete “${title}”? This cannot be undone.`)) return;
    const snapshot = rows;
    setRows((rs) => rs.filter((r) => r.id !== row.id));
    try {
      await deleteSectionItem(row.id);
      toast.success("Certification deleted");
    } catch (e) {
      setRows(snapshot);
      toast.error("Couldn't delete", { description: (e as Error).message });
    }
  };

  const openCreate = () => {
    setEditingItem({
      id: null,
      data: { ...BLANK_FORM },
    });
  };

  const openEdit = (row: SectionItemRow) => {
    const rawPublished = row.data.published;
    const isPub =
      rawPublished === undefined ||
      rawPublished === true ||
      rawPublished === "true" ||
      rawPublished === "1";
    const rawCover = row.data.showCoverImage;
    const isCover =
      rawCover === undefined ||
      rawCover === true ||
      rawCover === "true" ||
      rawCover === "1";

    setEditingItem({
      id: row.id,
      data: {
        title: (row.data.title as string) || "",
        provider: (row.data.provider as string) || "",
        issueDate: (row.data.issueDate as string) || "",
        published: isPub,
        showCoverImage: isCover,
        credentialUrl: (row.data.credentialUrl as string) || "",
        fileUrl: (row.data.fileUrl as string) || "",
        coverUrl: (row.data.coverUrl as string) || "",
        description: (row.data.description as string) || "",
      },
    });
  };

  const togglePublished = async (row: SectionItemRow, next: boolean) => {
    const nextData = { ...row.data, published: next ? "true" : "false" };
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, data: nextData } : r)));
    try {
      await updateSectionItem(row.id, nextData);
      const title = (row.data.title as string) || "Certification";
      toast.success(next ? `“${title}” is live` : `“${title}” moved to draft`);
    } catch (e) {
      setRows((rs) => rs.map((r) => (r.id === row.id ? row : r)));
      toast.error("Couldn't update status", { description: (e as Error).message });
    }
  };

  const saveForm = async () => {
    if (!editingItem) return;
    if (!editingItem.data.title.trim()) {
      toast.error("Title is required");
      return;
    }

    setSaving(true);
    const payload = {
      ...editingItem.data,
      published: editingItem.data.published ? "true" : "false",
      showCoverImage: editingItem.data.showCoverImage ? "true" : "false",
    };

    try {
      if (editingItem.id) {
        // Update existing
        await updateSectionItem(editingItem.id, payload);
        setRows((rs) =>
          rs.map((r) => (r.id === editingItem.id ? { ...r, data: payload } : r)),
        );
        toast.success("Certification updated");
      } else {
        // Create new row in section_items
        const position = rows.length ? Math.max(...rows.map((r) => r.position)) + 1 : 0;
        const { data, error } = await getSupabase()
          .from("section_items")
          .insert({
            section_key: "certifications",
            position,
            data: payload,
          })
          .select()
          .single();
        if (error) throw error;
        setRows((rs) => [...rs, data as SectionItemRow]);
        toast.success("Certification added");
      }
      setEditingItem(null);
    } catch (e) {
      toast.error("Couldn't save certification", { description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Certifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} {rows.length === 1 ? "certification" : "certifications"} · drag to reorder
            how clients see them on your portfolio.
          </p>
        </div>
        <Button onClick={openCreate} className="gap-2 self-start sm:self-auto">
          <Plus className="h-4 w-4" />
          Add certification
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center p-12 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading certifications…
            </div>
          ) : rows.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-lime">
                <Award className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-sm font-medium">No certifications yet</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Add your verified licenses, badges, or certificates to showcase your credentials.
              </p>
              <Button size="sm" onClick={openCreate} className="mt-4 gap-2">
                <Plus className="h-4 w-4" />
                Add certification
              </Button>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              modifiers={[restrictToVerticalAxis, restrictToParentElement]}
              onDragEnd={onDragEnd}
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10" />
                    <TableHead className="w-20">Document</TableHead>
                    <TableHead>Certification</TableHead>
                    <TableHead className="hidden md:table-cell">Provider</TableHead>
                    <TableHead className="hidden sm:table-cell">Issued</TableHead>
                    <TableHead className="w-[110px]">Status</TableHead>
                    <TableHead className="w-16 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
                    {rows.map((row) => (
                      <CertificationRow
                        key={row.id}
                        row={row}
                        onEdit={() => openEdit(row)}
                        onToggle={(next) => togglePublished(row, next)}
                        onRemove={() => remove(row)}
                      />
                    ))}
                  </SortableContext>
                </TableBody>
              </Table>
            </DndContext>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Certification Dialog */}
      {editingItem && (
        <Dialog open={true} onOpenChange={(open) => !open && setEditingItem(null)}>
          <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingItem.id ? "Edit Certification" : "Add Certification"}
              </DialogTitle>
              <DialogDescription>
                Upload your certificate image or PDF and fill in credential verification details.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="cert-title">Certification title *</Label>
                <Input
                  id="cert-title"
                  placeholder="e.g. JavaScript Developer Certification"
                  value={editingItem.data.title}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      data: { ...editingItem.data, title: e.target.value },
                    })
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="cert-provider">Provider / Issuer</Label>
                  <Input
                    id="cert-provider"
                    placeholder="e.g. freeCodeCamp, Shopify Partner Academy"
                    value={editingItem.data.provider}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        data: { ...editingItem.data, provider: e.target.value },
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cert-date">Issued date</Label>
                  <Input
                    id="cert-date"
                    placeholder="e.g. August 2026, June 2025"
                    value={editingItem.data.issueDate}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        data: { ...editingItem.data, issueDate: e.target.value },
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cert-link">Verification link (optional)</Label>
                <Input
                  id="cert-link"
                  placeholder="https://www.freecodecamp.org/certification/..."
                  value={editingItem.data.credentialUrl}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      data: { ...editingItem.data, credentialUrl: e.target.value },
                    })
                  }
                />
              </div>

              {/* Document upload field */}
              <div className="space-y-1.5">
                <Label>Certificate Document (Image or PDF)</Label>
                <CertFileUpload
                  value={editingItem.data.fileUrl}
                  onChange={(fileUrl) =>
                    setEditingItem({
                      ...editingItem,
                      data: { ...editingItem.data, fileUrl },
                    })
                  }
                />
              </div>

              {/* Optional cover image — especially useful for PDF documents */}
              <div className="space-y-1.5">
                <Label>Cover preview image (optional)</Label>
                <p className="text-[11px] text-muted-foreground">
                  For PDFs, upload a screenshot/image of the certificate so the card shows a real cover like Work projects.
                </p>
                <CertFileUpload
                  value={editingItem.data.coverUrl}
                  onChange={(coverUrl) =>
                    setEditingItem({
                      ...editingItem,
                      data: { ...editingItem.data, coverUrl },
                    })
                  }
                  accept="image/*"
                  imagesOnly
                />
              </div>

              {/* Show cover image toggle */}
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="cert-cover-toggle" className="text-xs font-medium cursor-pointer">
                    Show cover preview
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Show the cover image or PDF preview on the card (Work-style grid).
                  </p>
                </div>
                <Switch
                  id="cert-cover-toggle"
                  checked={editingItem.data.showCoverImage}
                  onCheckedChange={(checked) =>
                    setEditingItem({
                      ...editingItem,
                      data: { ...editingItem.data, showCoverImage: checked },
                    })
                  }
                />
              </div>

              {/* Published status toggle */}
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-card/40 p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="cert-pub-toggle" className="text-xs font-medium cursor-pointer">
                    Status (Live / Draft)
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Publish this certification to your live portfolio website.
                  </p>
                </div>
                <Switch
                  id="cert-pub-toggle"
                  checked={editingItem.data.published}
                  onCheckedChange={(checked) =>
                    setEditingItem({
                      ...editingItem,
                      data: { ...editingItem.data, published: checked },
                    })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cert-desc">Description / Skills demonstrated (optional)</Label>
                <Textarea
                  id="cert-desc"
                  rows={3}
                  placeholder="Details about topics covered, skills mastered, and key accomplishments..."
                  value={editingItem.data.description}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      data: { ...editingItem.data, description: e.target.value },
                    })
                  }
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                type="button"
                onClick={() => setEditingItem(null)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="button" onClick={saveForm} disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : editingItem.id ? (
                  "Save changes"
                ) : (
                  "Create certification"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function CertificationRow({
  row,
  onEdit,
  onToggle,
  onRemove,
}: {
  row: SectionItemRow;
  onEdit: () => void;
  onToggle: (next: boolean) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
  });

  const title = (row.data.title as string) || "Untitled Certification";
  const provider = (row.data.provider as string) || "—";
  const issueDate = (row.data.issueDate as string) || "—";
  const fileUrl = (row.data.fileUrl as string) || "";
  const credentialUrl = (row.data.credentialUrl as string) || "";
  const rawPublished = row.data.published;
  const isPublished =
    rawPublished === undefined || rawPublished === true || rawPublished === "true" || rawPublished === "1";

  const isImage = fileUrl && /\.(jpg|jpeg|png|webp|svg|gif)$/i.test(fileUrl);
  const isPdf = fileUrl && /\.pdf$/i.test(fileUrl);

  return (
    <TableRow
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
      className={isDragging ? "bg-card" : ""}
    >
      <TableCell className="w-10">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder"
          className="cursor-grab text-muted-foreground transition-colors hover:text-foreground active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </TableCell>

      <TableCell className="w-20">
        <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg border border-border bg-secondary">
          {isImage ? (
            <img src={fileUrl} alt={title} className="h-full w-full object-cover object-top" />
          ) : (
            <div className="flex flex-col items-center justify-center text-lime">
              <Award className="h-5 w-5" />
              {isPdf && (
                <span className="font-mono text-[8px] font-bold uppercase text-muted-foreground">
                  PDF
                </span>
              )}
            </div>
          )}
        </div>
      </TableCell>

      <TableCell>
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={onEdit}
            className="text-left font-medium text-foreground hover:text-lime hover:underline transition-colors"
          >
            {title}
          </button>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground md:hidden">
            <span>{provider}</span>
            {issueDate !== "—" && <span>· {issueDate}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            {credentialUrl ? (
              <a
                href={credentialUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 font-mono text-[11px] text-lime hover:underline"
              >
                Verification link <ExternalLink className="h-2.5 w-2.5" />
              </a>
            ) : null}
            {fileUrl ? (
              <a
                href={fileUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground hover:underline"
              >
                <FileText className="h-2.5 w-2.5 text-lime" />
                {isPdf ? "PDF Document" : "Certificate File"}
              </a>
            ) : null}
          </div>
        </div>
      </TableCell>

      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
        {provider}
      </TableCell>

      <TableCell className="hidden sm:table-cell text-sm font-mono text-muted-foreground">
        {issueDate}
      </TableCell>

      <TableCell>
        <div className="flex items-center gap-2">
          <Switch
            checked={isPublished}
            onCheckedChange={onToggle}
            aria-label={isPublished ? "Unpublish" : "Publish"}
          />
          <Badge variant={isPublished ? "secondary" : "outline"}>
            {isPublished ? "Live" : "Draft"}
          </Badge>
        </div>
      </TableCell>

      <TableCell className="text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open menu">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onEdit}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit details
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onRemove} className="text-destructive focus:text-destructive">
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}

function CertFileUpload({
  value,
  onChange,
  accept = "image/*,application/pdf",
  imagesOnly = false,
}: {
  value: string;
  onChange: (url: string) => void;
  accept?: string;
  imagesOnly?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadFile(file, "certifications");
      onChange(url);
      toast.success(imagesOnly ? "Cover image uploaded" : "Certificate uploaded");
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
    <div className="space-y-2">
      {value ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card/60 p-3">
            <div className="flex min-w-0 items-center gap-3">
              {isImage ? (
                <img
                  src={value}
                  alt="Certificate"
                  className="h-10 w-10 rounded border border-border object-cover"
                />
              ) : (
                <div className="grid h-10 w-10 place-items-center rounded bg-secondary text-lime">
                  <FileText className="h-5 w-5" />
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
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Replace"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                onClick={() => onChange("")}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {isWebUrl && !imagesOnly && (
            <p className="rounded-md border border-amber-500/20 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
              Note: You pasted a webpage link into the document field. To display a cover, upload an image file (PNG / JPG) or use the Cover preview field below.
            </p>
          )}
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="flex h-11 w-full items-center justify-center gap-2 border-dashed text-xs"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Uploading…
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              {imagesOnly
                ? "Upload Cover Image (.png, .jpg)"
                : "Upload Certificate Image (.png, .jpg) or PDF"}
            </>
          )}
        </Button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handleFile}
      />

      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={
          imagesOnly
            ? "Or paste image URL (https://.../cover.png)"
            : "Or paste direct image / PDF URL (e.g. https://.../cert.png)"
        }
        className="h-8 text-xs font-mono text-muted-foreground"
      />
    </div>
  );
}
