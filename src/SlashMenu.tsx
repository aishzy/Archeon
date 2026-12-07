import { useEffect, useMemo, useRef } from "react";
import {
  CalendarDays,
  Code2,
  Copy,
  Heading1,
  Heading2,
  Heading3,
  Info,
  Link2,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Table2,
  TextQuote,
  type LucideIcon,
} from "lucide-react";
import { SHORTCUTS } from "./shortcuts";

export interface SlashMenuItem {
  id: string;
  label: string;
  hint: string;
  keywords: string;
  shortcut?: string;
  Icon: LucideIcon;
}

export const slashMenuItems: SlashMenuItem[] = [
  { id: "paragraph", shortcut: SHORTCUTS.text, label: "Text", hint: "Just start writing with plain text", keywords: "text paragraph plain body", Icon: TextQuote },
  { id: "heading1", shortcut: SHORTCUTS.heading1, label: "Heading 1", hint: "Big section heading", keywords: "heading title h1 big", Icon: Heading1 },
  { id: "heading2", shortcut: SHORTCUTS.heading2, label: "Heading 2", hint: "Medium section heading", keywords: "heading h2 medium", Icon: Heading2 },
  { id: "heading3", shortcut: SHORTCUTS.heading3, label: "Heading 3", hint: "Small section heading", keywords: "heading h3 small", Icon: Heading3 },
  { id: "bullet", shortcut: SHORTCUTS.bulletList, label: "Bulleted list", hint: "Simple bulleted list", keywords: "bullet unordered list ul point", Icon: List },
  { id: "ordered", shortcut: SHORTCUTS.numberedList, label: "Numbered list", hint: "List with numbering", keywords: "number ordered list ol", Icon: ListOrdered },
  { id: "checklist", shortcut: SHORTCUTS.checklist, label: "Checklist", hint: "Track tasks with a checkbox", keywords: "check task todo checkbox list done", Icon: ListTodo },
  { id: "quote", label: "Quote", hint: "Capture a citation", keywords: "quote blockquote cite", Icon: TextQuote },
  { id: "callout", label: "Callout", hint: "Highlight important info", keywords: "callout info note warning highlight aside panel", Icon: Info },
  { id: "code", shortcut: SHORTCUTS.codeBlock, label: "Code block", hint: "Capture a snippet of code", keywords: "code snippet program pre", Icon: Code2 },
  { id: "divider", label: "Divider", hint: "Visually divide sections", keywords: "divider hr line rule separator", Icon: Minus },
  { id: "table", label: "Table", hint: "3×3 table with header row", keywords: "table grid rows columns tracker", Icon: Table2 },
  { id: "date", label: "Date / due date", hint: "Insert today or a due date", keywords: "date due calendar day time", Icon: CalendarDays },
  { id: "link", shortcut: SHORTCUTS.pageLink, label: "Link a page", hint: "Connect to another page", keywords: "link page connect internal wiki", Icon: Link2 },
  { id: "duplicate", shortcut: SHORTCUTS.duplicateBlock, label: "Duplicate block", hint: "Copy the current block below", keywords: "duplicate copy clone block", Icon: Copy },
];

interface SlashMenuProps {
  query: string;
  activeIndex: number;
  linkTargetCount: number;
  onActiveIndexChange: (index: number) => void;
  onSelect: (block: string) => void;
}

export function filterSlashItems(query: string) {
  const text = query.trim().toLowerCase();
  if (!text) return slashMenuItems;
  return slashMenuItems.filter((item) =>
    item.label.toLowerCase().includes(text) || item.keywords.includes(text),
  );
}

export function SlashMenu({ query, activeIndex, linkTargetCount, onActiveIndexChange, onSelect }: SlashMenuProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const items = useMemo(() => filterSlashItems(query), [query]);

  useEffect(() => {
    const child = listRef.current?.children[activeIndex + 1] as HTMLElement | undefined;
    child?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, query]);

  if (!items.length) {
    return (
      <div className="slash-menu" role="menu" aria-label="Insert a block">
        <div className="slash-menu-heading">INSERT BLOCK</div>
        <p className="slash-menu-empty">No blocks match “{query}”.</p>
      </div>
    );
  }

  return (
    <div className="slash-menu" role="menu" aria-label="Insert a block" ref={listRef}>
      <div className="slash-menu-heading">INSERT BLOCK</div>
      {items.map((item, index) => (
        <button
          type="button"
          role="menuitem"
          key={item.id}
          className={index === activeIndex ? "slash-menu-active" : ""}
          onMouseEnter={() => onActiveIndexChange(index)}
          onClick={() => onSelect(item.id)}
        >
          <span className="slash-menu-icon"><item.Icon size={13} /></span>
          <span className="slash-menu-copy">
            <span className="slash-menu-label">{item.id === "link" && linkTargetCount ? `${item.label} (${linkTargetCount})` : item.label}</span>
            <span className="slash-menu-hint">{item.id === "link" && !linkTargetCount ? "Create another page first" : item.hint}</span>
          </span>
          {item.shortcut && <span className="slash-menu-keys" aria-hidden="true">{item.shortcut}</span>}
        </button>
      ))}
    </div>
  );
}
