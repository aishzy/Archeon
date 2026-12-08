import { mergeAttributes, Node, wrappingInputRule } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ListTree, X } from "lucide-react";

interface TocHeading {
  id: string;
  text: string;
  level: number;
  pos: number;
}

function useHeadings(editor: NodeViewProps["editor"]): TocHeading[] {
  const [headings, setHeadings] = useState<TocHeading[]>([]);
  const refresh = useCallback(() => {
    const items: TocHeading[] = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === "heading") {
        const text = node.textContent.trim();
        if (text) items.push({ id: `h-${pos}`, text, level: node.attrs.level as number, pos });
      }
      return true;
    });
    setHeadings(items);
  }, [editor]);
  useEffect(() => {
    refresh();
    const raf = requestAnimationFrame(refresh);
    return () => cancelAnimationFrame(raf);
  }, [refresh]);
  useEffect(() => {
    editor.on("update", refresh);
    return () => {
      editor.off("update", refresh);
    };
  }, [editor, refresh]);
  return headings;
}

function TocView({ editor, deleteNode }: NodeViewProps) {
  const headings = useHeadings(editor);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!headings.length) return;
    const scroller = document.querySelector(".editor-area");
    const target: HTMLElement | Window = scroller instanceof HTMLElement ? scroller : window;
    const onScroll = () => {
      let current: string | null = null;
      for (const heading of headings) {
        const dom = editor.view.domAtPos(heading.pos + 1);
        const element = dom.node instanceof Element ? dom.node : dom.node.parentElement;
        if (!element) continue;
        if (element.getBoundingClientRect().top <= 120) current = heading.id;
      }
      setActiveId(current);
    };
    target.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => target.removeEventListener("scroll", onScroll);
  }, [editor, headings]);

  const grouped = useMemo(() => headings, [headings]);

  return (
    <NodeViewWrapper className="toc-block" data-toc="true">
      <div className="toc-header">
        <span className="toc-title"><ListTree size={13} /> Table of contents</span>
        <button type="button" className="toc-delete" aria-label="Remove table of contents" title="Remove" onClick={() => deleteNode()}>
          <X size={12} />
        </button>
      </div>
      {grouped.length ? (
        <nav className="toc-list" aria-label="Table of contents">
          {grouped.map((heading) => (
            <a
              key={heading.id}
              href="#"
              className={`toc-item toc-item-level-${heading.level}${activeId === heading.id ? " toc-item-active" : ""}`}
              onClick={(event) => {
                event.preventDefault();
                const dom = editor.view.domAtPos(heading.pos + 1);
                const element = dom.node instanceof Element ? dom.node : dom.node.parentElement;
                element?.scrollIntoView({ behavior: "smooth", block: "center" });
                editor.commands.setTextSelection(heading.pos + 1);
              }}
            >
              {heading.text}
            </a>
          ))}
        </nav>
      ) : (
        <p className="toc-empty">Add headings (H1–H3) to build the outline.</p>
      )}
    </NodeViewWrapper>
  );
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tableOfContents: {
      insertTableOfContents: () => ReturnType;
    };
  }
}

export const TableOfContents = Node.create({
  name: "tableOfContents",
  group: "block",
  atom: true,
  isolating: true,

  parseHTML() {
    return [{ tag: "div[data-toc]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-toc": "true" })];
  },

  addCommands() {
    return {
      insertTableOfContents: () => ({ commands }) =>
        commands.insertContent({ type: this.name }),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(TocView);
  },
});

export { wrappingInputRule };
