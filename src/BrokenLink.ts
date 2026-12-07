import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

/**
 * Marks internal `page://` links whose target page no longer exists so the
 * editor can render a clear "broken link" state. The set of live page ids is
 * pushed in from App via a transaction meta value, so it stays synchronized
 * with the workspace data.
 */

interface BrokenLinkState {
  pageIds: Set<string>;
  decorations: DecorationSet;
}

export const brokenLinkKey = new PluginKey<BrokenLinkState>("archeon-broken-links");

function buildDecorations(doc: ProseMirrorNode, pageIds: Set<string>): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText) return true;
    const link = node.marks.find((mark) => mark.type.name === "link");
    if (!link) return true;
    const href = link.attrs.href;
    if (typeof href !== "string" || !href.startsWith("page://")) return true;
    if (pageIds.has(href.slice("page://".length))) return true;
    decorations.push(
      Decoration.inline(pos, pos + node.nodeSize, {
        class: "page-link-broken",
        title: "This page no longer exists",
      }),
    );
    return true;
  });
  return DecorationSet.create(doc, decorations);
}

export const BrokenLink = Extension.create({
  name: "brokenLink",

  addProseMirrorPlugins() {
    return [
      new Plugin<BrokenLinkState>({
        key: brokenLinkKey,
        state: {
          init: () => ({ pageIds: new Set<string>(), decorations: DecorationSet.empty }),
          apply: (tr: Transaction, previous: BrokenLinkState) => {
            const meta = tr.getMeta(brokenLinkKey) as Set<string> | undefined;
            const pageIds = meta ?? previous.pageIds;
            if (!tr.docChanged && !meta) return previous;
            return { pageIds, decorations: buildDecorations(tr.doc, pageIds) };
          },
        },
        props: {
          decorations: (state: EditorState) => brokenLinkKey.getState(state)?.decorations ?? DecorationSet.empty,
        },
      }),
    ];
  },
});
