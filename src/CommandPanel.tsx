import { useEffect, useMemo, useRef, useState } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SHORTCUTS } from "./shortcuts";

export interface CommandItem {
  id: string;
  label: string;
  hint?: string;
  keywords: string;
  shortcut?: string;
  Icon: LucideIcon;
  run: () => void;
}

interface CommandPanelProps {
  commands: CommandItem[];
  onOpenShortcuts: () => void;
  onClose: () => void;
}

const RESULT_LIMIT = 9;

export function CommandPanel({ commands, onOpenShortcuts, onClose }: CommandPanelProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const items = useMemo(() => {
    const helpItem: CommandItem = {
      id: "shortcuts-help",
      label: "Keyboard shortcuts",
      hint: "See every shortcut in Archeon",
      keywords: "keyboard shortcut help keys hotkey",
      shortcut: SHORTCUTS.shortcutHelp,
      Icon: CornerDownLeft,
      run: onOpenShortcuts,
    };
    const pool = [...commands, helpItem];
    const text = query.trim().toLowerCase();
    if (!text) return pool.slice(0, RESULT_LIMIT);
    return pool
      .filter((item) => item.label.toLowerCase().includes(text) || item.keywords.includes(text))
      .slice(0, RESULT_LIMIT);
  }, [commands, query, onOpenShortcuts]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const item = listRef.current?.children[activeIndex];
    item?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const runItem = (item: CommandItem) => {
    item.run();
    onClose();
  };

  return (
    <div
      className="quick-switcher-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="quick-switcher" role="dialog" aria-modal="true" aria-label="Command panel">
        <div className="quick-switcher-input">
          <Search size={15} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((index) => Math.min(index + 1, items.length - 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((index) => Math.max(index - 1, 0));
              } else if (event.key === "Enter") {
                event.preventDefault();
                const item = items[activeIndex];
                if (item) runItem(item);
              } else if (event.key === "Escape") {
                event.preventDefault();
                onClose();
              }
            }}
            placeholder="Type a command…"
            aria-label="Search commands"
            aria-controls="command-panel-list"
          />
        </div>
        {items.length === 0 ? (
          <p className="quick-switcher-empty">No commands match “{query}”.</p>
        ) : (
          <div className="quick-switcher-list" id="command-panel-list" role="listbox" ref={listRef}>
            {items.map((item, index) => (
              <button
                type="button"
                key={item.id}
                role="option"
                aria-selected={index === activeIndex}
                className={`quick-switcher-item ${index === activeIndex ? "quick-switcher-item-active" : ""}`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => runItem(item)}
              >
                <span className="page-icon command-item-icon" aria-hidden="true"><item.Icon size={15} strokeWidth={1.8} /></span>
                <span className="quick-switcher-item-titles">
                  <strong>{item.label}</strong>
                  <small>{item.hint}</small>
                </span>
                {item.shortcut && <span className="command-shortcut" aria-hidden="true">{item.shortcut}</span>}
                {index === activeIndex && !item.shortcut && <CornerDownLeft size={13} />}
              </button>
            ))}
          </div>
        )}
        <div className="quick-switcher-footer">
          <span>↑ ↓ navigate</span>
          <span>↵ run</span>
          <span>esc close</span>
        </div>
      </div>
    </div>
  );
}
