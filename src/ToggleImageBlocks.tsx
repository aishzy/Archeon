import { mergeAttributes, Node, Extension, wrappingInputRule } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { Selection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/core";
import type { Level } from "@tiptap/extension-heading";

/**
 * Notion-style toggle headings: an official Details/DetailsSummary toggle
 * whose summary line is styled (and behaves) like H1–H3. The level persists
 * as a `data-level` attribute so it round-trips through save/reload.
 */
export const ToggleHeadingSummary = Node.create({
  name: "detailsSummary",

  group: "block",
  content: "inline*",
  defining: true,

  addAttributes() {
    return {
      level: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-level"),
        renderHTML: (attributes: { level?: string | number | null }) =>
          attributes.level ? { "data-level": String(attributes.level) } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "summary", priority: 60 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["summary", mergeAttributes(HTMLAttributes), 0];
  },
});

/**
 * Notion-style image block. Supports uploads (data URLs stored locally),
 * remote URLs, alt text, and percent width — all persisted as attributes.
 */
function ImageBlock({ node, updateAttributes, selected, getPos, editor, deleteNode }: NodeViewProps) {
  const src = (node.attrs.src as string) ?? "";
  const alt = (node.attrs.alt as string) ?? "";
  const width = (node.attrs.width as number | null) ?? 100;
  const nodeSize = node.nodeSize;

  const pickFile = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          updateAttributes({ src: reader.result, alt: file.name });
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  return (
    <NodeViewWrapper
      className={`image-block${selected ? " image-block-selected" : ""}`}
      data-width={width}
    >
      {src ? (
        <>
          <img src={src} alt={alt} className="image-block-img" draggable={false} />
          <div className="image-block-actions" contentEditable={false}>
            <input
              type="range"
              className="image-block-resize"
              aria-label="Resize image"
              min={25}
              max={100}
              step={5}
              defaultValue={width}
              onInput={(event) => updateAttributes({ width: Number((event.target as HTMLInputElement).value) })}
            />
            <button type="button" onClick={pickFile}>Replace</button>
            <button
              type="button"
              onClick={() => {
                const next = window.prompt("Alt text (describe the image)", alt);
                if (next !== null) updateAttributes({ alt: next });
              }}
            >
              Alt text
            </button>
            <button type="button" onClick={() => updateAttributes({ width: 100 })}>Reset</button>
            <button
              type="button"
              className="image-block-danger"
              onClick={() => {
                if (typeof getPos === "function") {
                  const pos = getPos();
                  if (typeof pos === "number") {
                    editor.commands.command(({ tr }) => {
                      const resolved = tr.doc.resolve(Math.max(0, Math.min(pos + nodeSize, tr.doc.content.size)));
                      tr.setSelection(Selection.near(resolved, 1));
                      return true;
                    });
                  }
                }
                deleteNode();
              }}
            >
              Remove
            </button>
          </div>
        </>
      ) : (
        <div className="image-block-upload" contentEditable={false}>
          <button type="button" className="image-block-upload-button" onClick={pickFile}>
            <span className="image-block-upload-title">Upload an image</span>
            <span className="image-block-upload-hint">Click to choose a file, or paste a URL below</span>
          </button>
          <input
            type="url"
            className="image-block-url-input"
            placeholder="Paste an image URL and press Enter"
            aria-label="Image URL"
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                const value = (event.target as HTMLInputElement).value.trim();
                if (value) updateAttributes({ src: value });
              }
            }}
          />
        </div>
      )}
    </NodeViewWrapper>
  );
}

export const ImageBlockExt = Node.create({
  name: "imageBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: null },
      title: { default: null },
      width: { default: 100 },
    };
  },

  parseHTML() {
    return [{ tag: "img[data-block-image]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["img", mergeAttributes(HTMLAttributes, { "data-block-image": "true" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageBlock);
  },

  addCommands() {
    return {
      insertImageBlock:
        (attrs?: { src?: string; alt?: string }) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { ...attrs } }),
    };
  },
});

/**
 * Markdown-style input rule for toggle blocks (Notion uses `+ ` for toggles).
 */
export const BlockInputRules = Extension.create({
  name: "blockInputRules",

  addInputRules() {
    return [
      wrappingInputRule({
        find: /^\+\s$/,
        type: this.editor.schema.nodes.details,
        getAttributes: () => ({}),
      }),
    ];
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    imageBlock: {
      insertImageBlock: (attrs?: { src?: string; alt?: string }) => ReturnType;
    };
  }
}

/**
 * Turn the selection into a toggle, styling its summary as a heading level
 * (Notion's toggle heading). Level 1–3 = heading, null = plain toggle.
 */
export function setToggleHeading(editor: Editor, level: Level | null) {
  const chain = editor.chain().focus();

  if (level === null) {
    // Strip the heading style from the summary we're inside.
    return chain
      .command(({ state, tr, dispatch }) => {
        const { $from } = state.selection;
        for (let depth = 1; depth <= $from.depth; depth += 1) {
          const node = $from.node(depth);
          if (node.type.name === "detailsSummary") {
            if (dispatch) tr.setNodeMarkup($from.before(depth), undefined, { ...node.attrs, level: null });
            return true;
          }
        }
        return false;
      })
      .run();
  }

  // Inside a summary already? Just restyle it. Otherwise wrap into a toggle first.
  const insideSummary = (() => {
    const { $from } = editor.state.selection;
    for (let depth = 1; depth <= $from.depth; depth += 1) {
      if ($from.node(depth).type.name === "detailsSummary") return true;
    }
    return false;
  })();

  if (insideSummary) {
    return chain
      .command(({ state, tr, dispatch }) => {
        const { $from } = state.selection;
        for (let depth = 1; depth <= $from.depth; depth += 1) {
          const node = $from.node(depth);
          if (node.type.name === "detailsSummary") {
            if (dispatch) tr.setNodeMarkup($from.before(depth), undefined, { ...node.attrs, level });
            return true;
          }
        }
        return false;
      })
      .run();
  }

  // Wrap in a toggle, then style the summary of the toggle we just created.
  return chain
    .setDetails()
    .command(({ state, tr, dispatch }) => {
      const { $from } = state.selection;
      for (let depth = 1; depth <= $from.depth; depth += 1) {
        const node = $from.node(depth);
        if (node.type.name === "detailsSummary") {
          if (dispatch) tr.setNodeMarkup($from.before(depth), undefined, { ...node.attrs, level });
          return true;
        }
      }
      return false;
    })
    .run();
}
