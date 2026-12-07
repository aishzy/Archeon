import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { mod } from "./shortcuts";
import { SHORTCUT_GROUPS } from "./shortcuts";

interface ShortcutHelpDialogProps {
  onClose: () => void;
}

export function ShortcutHelpDialog({ onClose }: ShortcutHelpDialogProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="quick-switcher-overlay shortcut-help-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="quick-switcher shortcut-help" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
        <div className="shortcut-help-header">
          <div>
            <h2>Keyboard shortcuts</h2>
            <p>
              Use <kbd>{mod}</kbd> on {mod === "⌘" ? "macOS" : "Windows and Linux"}
              {" "}where these show {mod === "⌘" ? "⌘" : "Ctrl+"}.
            </p>
          </div>
          <button type="button" ref={closeRef} className="icon-button" aria-label="Close shortcuts" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="shortcut-help-groups">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} className="shortcut-group">
              <h3>{group.title}</h3>
              <ul>
                {group.shortcuts.map((shortcut) => (
                  <li key={shortcut.label}>
                    <span>{shortcut.label}</span>
                    <span className="shortcut-keys">{shortcut.keys}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
