import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { mod, SHORTCUT_GROUPS } from "./shortcuts";

interface ShortcutHelpDialogProps {
  onClose: () => void;
}

/** Renders a key combo string like "Ctrl+Shift+↑ · Ctrl+Shift+↓" as kbd keycaps. */
function ShortcutKeys({ combo }: { combo: string }) {
  const parts = combo
    .replace(/\s+\/\s+/g, "·")
    .split("·")
    .map((part) => part.trim())
    .filter(Boolean);
  return (
    <span className="shortcut-keys">
      {parts.map((part, index) => (
        <Fragment key={part}>
          {index > 0 && <span className="shortcut-keys-sep" aria-hidden="true">·</span>}
          <span className="shortcut-keys-combo">
            {part.split("+").filter(Boolean).map((key) => (
              <kbd key={key}>{key}</kbd>
            ))}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

export function ShortcutHelpDialog({ onClose }: ShortcutHelpDialogProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SHORTCUT_GROUPS;
    return SHORTCUT_GROUPS.map((group) => ({
      ...group,
      shortcuts: group.shortcuts.filter(
        (shortcut) =>
          shortcut.label.toLowerCase().includes(q) ||
          shortcut.keys.toLowerCase().includes(q),
      ),
    })).filter((group) => group.shortcuts.length > 0);
  }, [query]);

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
          <h2>Keyboard shortcuts</h2>
          <button type="button" ref={closeRef} className="icon-button" aria-label="Close shortcuts" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <label className="shortcut-search">
          <Search size={13} />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search shortcuts"
            aria-label="Search shortcuts"
            spellCheck={false}
            autoComplete="off"
          />
          {query && (
            <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label="Clear search">
              <X size={12} />
            </button>
          )}
        </label>
        <div className="shortcut-help-body">
          {filteredGroups.length === 0 ? (
            <p className="shortcut-no-results">No matching shortcuts</p>
          ) : (
            <div className="shortcut-help-groups">
              {filteredGroups.map((group) => (
                <section key={group.title} className="shortcut-group">
                  <h3>{group.title}</h3>
                  <ul>
                    {group.shortcuts.map((shortcut) => (
                      <li key={shortcut.label} className="shortcut-row">
                        <span>{shortcut.label}</span>
                        <ShortcutKeys combo={shortcut.keys} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
        <div className="shortcut-help-footer">
          <span>
            Use <kbd>{mod}</kbd> on {mod === "⌘" ? "macOS" : "Windows and Linux"}{" "}
            wherever these show <kbd>{mod === "⌘" ? "⌘" : "Ctrl"}</kbd>.
          </span>
        </div>
      </div>
    </div>
  );
}
