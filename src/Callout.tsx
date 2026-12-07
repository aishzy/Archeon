import { mergeAttributes, Node, wrappingInputRule } from "@tiptap/core";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { Check, Info, TriangleAlert, X } from "lucide-react";

type CalloutVariant = "info" | "note" | "warning";

const variantIcons: Record<CalloutVariant, { Icon: typeof Info; label: string }> = {
  info: { Icon: Info, label: "Info" },
  note: { Icon: Check, label: "Note" },
  warning: { Icon: TriangleAlert, label: "Warning" },
};

function CalloutBlock({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const variant = (node.attrs.variant as CalloutVariant) ?? "info";
  const { Icon, label } = variantIcons[variant] ?? variantIcons.info;
  return (
    <NodeViewWrapper className={`callout-block callout-${variant}`} data-variant={variant}>
      <button
        type="button"
        className="callout-variant-button"
        aria-label={`Change callout style (currently ${label.toLowerCase()})`}
        title="Change callout style"
        onClick={() => {
          const order: CalloutVariant[] = ["info", "note", "warning"];
          const next = order[(order.indexOf(variant) + 1) % order.length];
          updateAttributes({ variant: next });
        }}
      >
        <Icon size={15} />
      </button>
      <NodeViewContent />
      <button
        type="button"
        className="callout-delete"
        aria-label="Remove callout"
        title="Remove callout"
        onClick={() => deleteNode()}
      >
        <X size={13} />
      </button>
    </NodeViewWrapper>
  );
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: {
      setCallout: () => ReturnType;
      toggleCallout: () => ReturnType;
    };
  }
}

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",

  addAttributes() {
    return {
      variant: {
        default: "info",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-variant") ?? "info",
        renderHTML: (attributes: { variant?: string }) => ({ "data-variant": attributes.variant ?? "info" }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-callout]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-callout": "true" }), 0];
  },

  addCommands() {
    return {
      setCallout: () => ({ commands }) => commands.wrapIn(this.name, {}),
      toggleCallout: () => ({ commands }) => commands.toggleWrap(this.name, {}),
    };
  },

  addKeyboardShortcuts() {
    return {
      "Mod-Shift-c": () => this.editor.commands.toggleCallout(),
    };
  },

  addInputRules() {
    return [
      wrappingInputRule({
        find: /^(?:\|\||::)\s$/,
        type: this.type,
      }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutBlock);
  },
});
