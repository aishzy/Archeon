import { mergeAttributes, Node } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";

function PageDateInput({ node, updateAttributes }: NodeViewProps) {
  return (
    <NodeViewWrapper as="span" className="page-date-node">
      <input
        type="date"
        value={node.attrs.date}
        aria-label="Date or task due date"
        onChange={(event) => updateAttributes({ date: event.target.value })}
      />
    </NodeViewWrapper>
  );
}

export const PageDate = Node.create({
  name: "pageDate",
  group: "inline",
  inline: true,
  atom: true,

  addAttributes() {
    return {
      date: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("datetime") ?? "",
        renderHTML: (attributes: { date?: string }) => attributes.date ? { datetime: attributes.date } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "time[data-page-date]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return ["time", mergeAttributes(HTMLAttributes, { "data-page-date": "true" }), node.attrs.date || "Set date"];
  },

  addNodeView() {
    return ReactNodeViewRenderer(PageDateInput);
  },
});
