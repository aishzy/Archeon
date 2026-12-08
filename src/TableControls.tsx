import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/core";
import {
  Columns3,
  Rows3,
  Table,
  Trash2,
} from "lucide-react";

interface TableControlsProps {
  editor: Editor | null;
}

/**
 * Floating toolbar shown while the selection is inside a table —
 * Notion-style row/column management + delete table.
 */
export function TableControls({ editor }: TableControlsProps) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!editor) return;
    const update = () => {
      if (!editor.isActive("table")) {
        setPosition(null);
        return;
      }
      let node: HTMLElement | null = editor.view.domAtPos(editor.state.selection.from).node as HTMLElement;
      let tableEl: HTMLElement | null = node instanceof Element ? (node.closest("table") as HTMLElement | null) : null;
      if (!tableEl) {
        const anchor = node instanceof Element ? node.parentElement : null;
        tableEl = anchor?.closest("table") ?? null;
      }
      if (!tableEl) {
        setPosition(null);
        return;
      }
      setPosition({
        top: tableEl.offsetTop - 32,
        left: tableEl.offsetLeft,
      });
    };
    update();
    editor.on("selectionUpdate", update);
    editor.on("transaction", update);
    return () => {
      editor.off("selectionUpdate", update);
      editor.off("transaction", update);
    };
  }, [editor]);

  if (!editor || !position || !editor.isActive("table")) return null;

  return (
    <div className="table-controls" role="toolbar" aria-label="Table controls" style={{ top: position.top, left: position.left }}>
      <button type="button" title="Add row above" aria-label="Add row above" onClick={() => editor.chain().focus().addRowBefore().run()}><Rows3 size={12} /> + row ↑</button>
      <button type="button" title="Add row below" aria-label="Add row below" onClick={() => editor.chain().focus().addRowAfter().run()}><Rows3 size={12} /> + row ↓</button>
      <button type="button" title="Add column before" aria-label="Add column before" onClick={() => editor.chain().focus().addColumnBefore().run()}><Columns3 size={12} /> + col ←</button>
      <button type="button" title="Add column after" aria-label="Add column after" onClick={() => editor.chain().focus().addColumnAfter().run()}><Columns3 size={12} /> + col →</button>
      <button type="button" title="Delete row" aria-label="Delete row" onClick={() => editor.chain().focus().deleteRow().run()}><Rows3 size={12} /> − row</button>
      <button type="button" title="Delete column" aria-label="Delete column" onClick={() => editor.chain().focus().deleteColumn().run()}><Columns3 size={12} /> − col</button>
      <button type="button" title="Toggle header row" aria-label="Toggle header row" onClick={() => editor.chain().focus().toggleHeaderRow().run()}><Table size={12} /> header</button>
      <button type="button" title="Delete table" aria-label="Delete table" className="table-controls-danger" onClick={() => editor.chain().focus().deleteTable().run()}><Trash2 size={12} /></button>
    </div>
  );
}
