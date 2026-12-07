import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";

/**
 * A floating handle rendered next to the top-level block that contains the
 * selection. Clicking it opens the block menu; the block's index travels with
 * a DOM event so App can react without stale closures.
 */
export const BLOCK_MENU_EVENT = "archeon-block-menu";

export interface BlockMenuDetail {
  index: number;
  rect: { left: number; top: number; bottom: number };
}

function createHandleNode(
  view: EditorView,
  getPos: () => number | undefined,
  blockIndex: number
) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "block-handle";
  button.setAttribute("aria-label", "Block actions");
  button.title = "Block actions";
  button.textContent = "⠿";
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    const bounds = button.getBoundingClientRect();
    const detail: BlockMenuDetail = {
      index: blockIndex,
      rect: { left: bounds.left, top: bounds.top, bottom: bounds.bottom },
    };
    window.dispatchEvent(new CustomEvent<BlockMenuDetail>(BLOCK_MENU_EVENT, { detail }));
    void view;
    void getPos;
  });
  return button;
}

function handleDecorations(state: EditorState) {
  const { doc, selection } = state;
  if (doc.childCount === 0) return DecorationSet.empty;
  const index = Math.min(Math.max(selection.$from.index(0), 0), doc.childCount - 1);
  let blockStart = 0;
  for (let child = 0; child < index; child += 1) blockStart += doc.child(child).nodeSize;
  const widget = Decoration.widget(
    blockStart,
    (view, getPos) => createHandleNode(view, getPos, index),
    { side: -1 }
  );
  return DecorationSet.create(doc, [widget]);
}

export const BlockHandle = Extension.create({
  name: "blockHandle",

  addProseMirrorPlugins() {
    const key = new PluginKey("blockHandle");
    return [
      new Plugin({
        key,
        state: {
          init: (_, state) => handleDecorations(state),
          apply: (tr, value, _oldState, newState) =>
            tr.docChanged || tr.selectionSet ? handleDecorations(newState) : value,
        },
        props: {
          decorations: (state) => key.getState(state),
        },
      }),
    ];
  },
});
