import { useEffect, useRef } from "react";
import { PAGE_ICONS } from "./pageIcons";

interface IconPickerProps {
  currentIcon?: string;
  onPick: (icon: string | undefined) => void;
  onClose: () => void;
}

export function IconPicker({ currentIcon, onPick, onClose }: IconPickerProps) {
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
    <div className="icon-picker-panel popover page-icon-popover" role="dialog" aria-label="Choose a page icon" ref={panelRef}>
      <div className="page-menu-caption">PAGE ICON</div>
      {currentIcon && (
        <button type="button" className="popover-action" onClick={() => { onPick(undefined); onClose(); }}>
          Remove icon
        </button>
      )}
      <div className="icon-picker-grid">
        {PAGE_ICONS.map((icon) => (
          <button
            type="button"
            key={icon}
            className="icon-picker-option"
            aria-label={`Use ${icon} as page icon`}
            aria-pressed={currentIcon === icon}
            onClick={() => { onPick(icon); onClose(); }}
          >
            {icon}
          </button>
        ))}
      </div>
    </div>
  );
}
