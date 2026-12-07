import { useEffect, useRef } from "react";
import { PAGE_COVERS } from "./pageCovers";

interface CoverPickerProps {
  currentCover?: string;
  onPick: (cover: string | undefined) => void;
  onClose: () => void;
}

export function CoverPicker({ currentCover, onPick, onClose }: CoverPickerProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointerDown = (event: Event) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) onClose();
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

  return (
    <div className="icon-picker-panel popover page-cover-popover" role="dialog" aria-label="Choose a page cover" ref={panelRef}>
      <div className="page-menu-caption">PAGE COVER</div>
      {currentCover && (
        <button type="button" className="popover-action" onClick={() => { onPick(undefined); onClose(); }}>
          Remove cover
        </button>
      )}
      <div className="cover-picker-grid">
        {PAGE_COVERS.map((cover) => (
          <button
            type="button"
            key={cover.id}
            className="cover-option"
            aria-label={`Use ${cover.label} cover`}
            aria-pressed={currentCover === cover.id}
            onClick={() => { onPick(cover.id); onClose(); }}
          >
            <span className={`cover-swatch cover-${cover.id}`} aria-hidden="true" />
            <span className="cover-option-label">{cover.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
