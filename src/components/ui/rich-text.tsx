import { useEffect, useRef, type ElementType } from "react";
import { Bold, Italic, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { sanitizeRichText } from "@/lib/rich-text";

/** Renders saved rich text on the public site. */
export function RichText({
  html,
  as: Tag = "span",
  className,
}: {
  html: string;
  as?: ElementType;
  className?: string;
}) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: sanitizeRichText(html) }} />;
}

/**
 * A minimal bold/italic editor.
 *
 * Deliberately a plain contenteditable rather than a full editor library: the
 * only formatting the design uses is bold and italic, and this keeps the public
 * bundle free of an editor dependency.
 */
export function RichTextEditor({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Only write into the DOM when the value differs, otherwise every keystroke
  // would reset the caret to the start of the field.
  useEffect(() => {
    const el = ref.current;
    if (el && el.innerHTML !== value) el.innerHTML = sanitizeRichText(value);
  }, [value]);

  const format = (command: "bold" | "italic") => {
    ref.current?.focus();
    document.execCommand(command);
    if (ref.current) onChange(sanitizeRichText(ref.current.innerHTML));
  };

  return (
    <div className={cn("rounded-md border border-input", className)}>
      <div className="flex items-center gap-1 border-b border-input px-2 py-1.5">
        <ToolbarButton label="Bold" onClick={() => format("bold")}>
          <Bold className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton label="Italic" onClick={() => format("italic")}>
          <Italic className="h-3.5 w-3.5" />
        </ToolbarButton>
        <ToolbarButton
          label="Clear formatting"
          onClick={() => {
            ref.current?.focus();
            document.execCommand("removeFormat");
            if (ref.current) onChange(sanitizeRichText(ref.current.innerHTML));
          }}
        >
          <Undo2 className="h-3.5 w-3.5" />
        </ToolbarButton>
        <span className="ml-auto text-[11px] text-muted-foreground">Ctrl+B for bold</span>
      </div>

      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder}
        data-placeholder={placeholder}
        onInput={(e) => onChange(sanitizeRichText(e.currentTarget.innerHTML))}
        onBlur={(e) => onChange(sanitizeRichText(e.currentTarget.innerHTML))}
        onPaste={(e) => {
          // Paste as plain text so copied styles from Word or a webpage don't
          // arrive as markup the sanitizer would silently drop.
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
        className="min-h-[96px] w-full px-3 py-2 text-sm leading-relaxed focus-visible:outline-none empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]"
      />
    </div>
  );
}

function ToolbarButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      // Keep focus in the editor so the command applies to the current selection.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="grid h-7 w-7 place-items-center rounded text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
    >
      {children}
    </button>
  );
}
