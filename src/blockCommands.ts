import { Fragment, type Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Selection } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

export function moveCurrentBlock(view: EditorView, direction: -1 | 1) {
  const { doc, selection } = view.state;
  const blocks: { node: ProseMirrorNode; position: number }[] = [];
  doc.forEach((node, position) => blocks.push({ node, position }));
  const index = selection.$from.index(0);
  const current = blocks[index];
  const neighbor = blocks[index + direction];
  if (!current || !neighbor) return false;

  const from = direction < 0 ? neighbor.position : current.position;
  const to = direction < 0
    ? current.position + current.node.nodeSize
    : neighbor.position + neighbor.node.nodeSize;
  const ordered = direction < 0
    ? [current.node, neighbor.node]
    : [neighbor.node, current.node];
  const offsetInCurrent = selection.from - current.position;
  const movedStart = direction < 0 ? neighbor.position : current.position + neighbor.node.nodeSize;
  const transaction = view.state.tr.replaceWith(from, to, Fragment.fromArray(ordered));
  const nextPosition = Math.max(0, Math.min(transaction.doc.content.size, movedStart + offsetInCurrent));
  transaction.setSelection(Selection.near(transaction.doc.resolve(nextPosition)));
  view.dispatch(transaction.scrollIntoView());
  return true;
}

export function deleteCurrentBlock(view: EditorView) {
  const { doc, selection } = view.state;
  const blocks: { node: ProseMirrorNode; position: number }[] = [];
  doc.forEach((node, position) => blocks.push({ node, position }));
  const current = blocks[selection.$from.index(0)];
  if (!current) return false;

  const end = current.position + current.node.nodeSize;
  const transaction = doc.childCount === 1
    ? view.state.tr.replaceWith(current.position, end, view.state.schema.nodes.paragraph.create())
    : view.state.tr.delete(current.position, end);
  transaction.setSelection(Selection.near(transaction.doc.resolve(current.position + 1)));
  view.dispatch(transaction.scrollIntoView());
  return true;
}

export function duplicateCurrentBlock(view: EditorView) {
  const { doc, selection, tr } = view.state;
  const blocks: { node: ProseMirrorNode; position: number }[] = [];
  doc.forEach((node, position) => blocks.push({ node, position }));
  const current = blocks[selection.$from.index(0)];
  if (!current) return false;

  const copy = current.node.copy(current.node.content);
  const insertAt = current.position + current.node.nodeSize;
  const offsetInCurrent = selection.from - current.position;
  const transaction = tr.insert(insertAt, copy);
  transaction.setSelection(Selection.near(transaction.doc.resolve(insertAt + 1 + offsetInCurrent)));
  view.dispatch(transaction.scrollIntoView());
  return true;
}
