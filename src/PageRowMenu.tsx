import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Archive, ArrowRight, Copy, CornerLeftUp, CornerLeftDown, Star, Trash2 } from "lucide-react";
import type { Page } from "./database";

interface PageRowMenuProps {
  page: Page;
  anchor: HTMLElement | null;
  moveTargets: { id: string; label: string }[];
  onRename: (page: Page, title: string) => void;
  onDuplicate: (page: Page) => void;
  onToggleFavorite: (page: Page) => void;
  onArchive: (page: Page) => void;
  onDelete: (page: Page) => void;
  onMove: (page: Page, parentId: string | undefined) => void;
  onReorder: (page: Page, direction: -1 | 1) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onClose: () => void;
}

export function PageRowMenu({
  page,
  anchor,
  moveTargets,
  onRename,
  onDuplicate,
  onToggleFavorite,
  onArchive,
  onDelete,
  onMove,
  onReorder,
  canMoveUp,
  canMoveDown,
  onClose,
}: PageRowMenuProps) {
  const [renaming, setRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState(page.title || "");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [style, setStyle] = useState<{ top: number; left: number; maxHeight: number; flip: boolean } | null>(null);

  // Anchor the portal-rendered menu to its trigger button, flipping/clamping to the viewport.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu || !anchor) return;
    const anchorRect = anchor.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const margin = 8;
    const spaceBelow = window.innerHeight - anchorRect.bottom - margin;
    const spaceAbove = anchorRect.top - margin;
    const flip = spaceBelow < menuRect.height && spaceAbove > spaceBelow;
    const availableSpace = Math.max(160, flip ? spaceAbove : spaceBelow);
    const left = Math.max(margin, Math.min(anchorRect.right - menuRect.width, window.innerWidth - menuRect.width - margin));
    setStyle({
      top: flip ? Math.max(margin, anchorRect.top - menuRect.height) : anchorRect.bottom + 2,
      left,
      maxHeight: availableSpace,
      flip,
    });
  }, [anchor]);

  useEffect(() => {
    if (renaming) inputRef.current?.focus();
  }, [renaming]);

  useEffect(() => {
    const onPointerDown = (event: Event) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const submitRename = () => {
    const value = draftTitle.trim();
    if (value && value !== page.title) onRename(page, value);
    setRenaming(false);
  };

  const menu = (
    <div
      className={`page-row-menu${style?.flip ? " page-row-menu-flip" : ""}`}
      role="menu"
      aria-label={`${page.title || "Untitled"} actions`}
      ref={menuRef}
      style={
        style
          ? { position: "fixed", top: style.top, left: style.left, maxHeight: style.maxHeight, overflowY: "auto", visibility: "visible" }
          : { position: "fixed", visibility: "hidden" }
      }
    >
      {renaming ? (
        <div className="page-rename-field">
          <input
            ref={inputRef}
            value={draftTitle}
            aria-label="Page name"
            onChange={(event) => setDraftTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submitRename();
              } else if (event.key === "Escape") {
                event.preventDefault();
                setRenaming(false);
              }
            }}
            onBlur={submitRename}
          />
        </div>
      ) : (
        <>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setDraftTitle(page.title || "");
              setRenaming(true);
            }}
          >
            <ArrowRight size={14} /> Rename
          </button>
          <button type="button" role="menuitem" disabled={!canMoveUp} onClick={() => { onReorder(page, -1); onClose(); }}>
            <CornerLeftUp size={14} /> Move up
          </button>
          <button type="button" role="menuitem" disabled={!canMoveDown} onClick={() => { onReorder(page, 1); onClose(); }}>
            <CornerLeftDown size={14} /> Move down
          </button>
          <button type="button" role="menuitem" onClick={() => { onDuplicate(page); onClose(); }}>
            <Copy size={14} /> Duplicate
          </button>
          <button type="button" role="menuitem" onClick={() => { onToggleFavorite(page); onClose(); }}>
            <Star size={14} fill={page.favorite ? "currentColor" : "none"} />
            {page.favorite ? "Remove favorite" : "Add to favorites"}
          </button>
          <button type="button" role="menuitem" onClick={() => { onArchive(page); onClose(); }}>
            <Archive size={14} /> Archive
          </button>
          <div className="page-row-menu-separator" />
          <div className="page-menu-caption">MOVE INSIDE</div>
          <select
            className="page-move-select"
            aria-label={`Move ${page.title || "Untitled"} inside another page`}
            value={page.parentId ?? ""}
            onChange={(event) => {
              onMove(page, event.target.value || undefined);
              onClose();
            }}
          >
            <option value="">Top level</option>
            {moveTargets.map((target) => (
              <option key={target.id} value={target.id}>{target.label}</option>
            ))}
          </select>
          <div className="page-row-menu-separator" />
          <button
            type="button"
            role="menuitem"
            className="page-row-menu-danger"
            onClick={() => { onDelete(page); onClose(); }}
          >
            <Trash2 size={14} /> Delete
          </button>
        </>
      )}
    </div>
  );
  return createPortal(menu, document.body);
}
