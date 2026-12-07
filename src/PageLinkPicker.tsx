import { useEffect, useMemo, useRef } from "react";
import { FileText, Archive } from "lucide-react";

export interface LinkPickerPage {
  id: string;
  title: string;
  icon?: string;
  archived: boolean;
}

interface PageLinkPickerProps {
  query: string;
  activeIndex: number;
  pages: LinkPickerPage[];
  onActiveIndexChange: (index: number) => void;
  onSelect: (id: string) => void;
  onClose: () => void;
}

function matches(page: LinkPickerPage, text: string) {
  return (page.title || "Untitled").toLowerCase().includes(text);
}

export function filterLinkPages(pages: LinkPickerPage[], query: string) {
  const text = query.trim().toLowerCase();
  if (!text) return pages;
  return pages.filter((page) => matches(page, text));
}

export function PageLinkPicker({ query, activeIndex, pages, onActiveIndexChange, onSelect, onClose }: PageLinkPickerProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const items = useMemo(() => filterLinkPages(pages, query), [pages, query]);

  useEffect(() => {
    const child = listRef.current?.children[activeIndex] as HTMLElement | undefined;
    child?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, query]);

  if (!items.length) {
    return (
      <div className="slash-menu page-link-picker" role="dialog" aria-label="Link to a page">
        <div className="slash-menu-heading">LINK TO A PAGE</div>
        <p className="slash-menu-empty">
          {pages.length ? `No pages match “${query}”.` : "Create another page to link it here."}
        </p>
      </div>
    );
  }

  return (
    <div className="slash-menu page-link-picker" role="dialog" aria-label="Link to a page" ref={listRef}>
      <div className="slash-menu-heading">LINK TO A PAGE</div>
      {items.map((page, index) => (
        <button
          type="button"
          key={page.id}
          className={index === activeIndex ? "slash-menu-active" : ""}
          onMouseEnter={() => onActiveIndexChange(index)}
          onClick={() => onSelect(page.id)}
        >
          <span className="slash-menu-icon">
            {page.archived ? <Archive size={13} /> : page.icon ? <span className="picker-page-icon">{page.icon}</span> : <FileText size={13} />}
          </span>
          <span className="slash-menu-copy">
            <span className="slash-menu-label">
              {page.title || "Untitled"}
              {page.archived ? <span className="picker-archived-tag">Archived</span> : null}
            </span>
          </span>
        </button>
      ))}
      <button type="button" className="picker-cancel" onClick={onClose}>
        Esc to cancel
      </button>
    </div>
  );
}
