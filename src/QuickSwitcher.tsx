import { useEffect, useMemo, useRef, useState } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { getPlainText, type Page } from "./database";
import { PageGlyph } from "./PageGlyph";

interface QuickSwitcherProps {
  pages: Page[];
  onOpenPage: (id: string) => void;
  onClose: () => void;
}

const RESULT_LIMIT = 8;

export function QuickSwitcher({ pages, onOpenPage, onClose }: QuickSwitcherProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const pool = [...pages].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!normalized) return pool.slice(0, RESULT_LIMIT);
    return pool
      .filter(
        (page) =>
          (page.title || "Untitled").toLowerCase().includes(normalized) ||
          getPlainText(page.content).includes(normalized),
      )
      .sort((a, b) => {
        const aTitle = (a.title || "Untitled").toLowerCase().includes(normalized) ? 0 : 1;
        const bTitle = (b.title || "Untitled").toLowerCase().includes(normalized) ? 0 : 1;
        return aTitle - bTitle || b.updatedAt - a.updatedAt;
      })
      .slice(0, RESULT_LIMIT);
  }, [pages, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const item = listRef.current?.children[activeIndex];
    item?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const open = (id: string) => {
    onOpenPage(id);
    onClose();
  };

  return (
    <div
      className="quick-switcher-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="quick-switcher" role="dialog" aria-modal="true" aria-label="Find a page">
        <div className="quick-switcher-input">
          <Search size={15} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((index) => Math.min(index + 1, results.length - 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((index) => Math.max(index - 1, 0));
              } else if (event.key === "Enter") {
                event.preventDefault();
                const page = results[activeIndex];
                if (page) open(page.id);
              } else if (event.key === "Escape") {
                event.preventDefault();
                onClose();
              }
            }}
            placeholder="Search pages by title or content…"
            aria-label="Search pages"
            aria-controls="quick-switcher-list"
          />
        </div>
        {results.length === 0 ? (
          <p className="quick-switcher-empty">
            {query ? "No pages match your search." : "No pages yet — create one first."}
          </p>
        ) : (
          <div className="quick-switcher-list" id="quick-switcher-list" role="listbox" ref={listRef}>
            {results.map((page, index) => {
              const parent = pages.find((item) => item.id === page.parentId);
              const location = parent
                ? `in ${parent.title || "Untitled"}`
                : page.folder
                  ? `in ${page.folder}`
                  : "top level";
              return (
                <button
                  type="button"
                  key={page.id}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={`quick-switcher-item ${index === activeIndex ? "quick-switcher-item-active" : ""}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => open(page.id)}
                >
                  <PageGlyph icon={page.icon} favorite={page.favorite} size={15} />
                  <span className="quick-switcher-item-titles">
                    <strong>{page.title || "Untitled"}</strong>
                    <small>{location}</small>
                  </span>
                  {index === activeIndex && <CornerDownLeft size={13} />}
                </button>
              );
            })}
          </div>
        )}
        <div className="quick-switcher-footer">
          <span>↑ ↓ navigate</span>
          <span>↵ open</span>
          <span>esc close</span>
        </div>
      </div>
    </div>
  );
}
