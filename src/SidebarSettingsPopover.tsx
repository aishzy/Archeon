import { useEffect, useRef } from "react";
import {
  PAGE_WIDTH_LABELS,
  TYPOGRAPHY_LABELS,
  SIDEBAR_SECTION_LABELS,
  type SidebarSection,
  type WorkspacePreferences,
  type PageWidth,
  type Typography,
} from "./workspacePreferences";
import { ArrowDown, ArrowUp } from "lucide-react";

interface SidebarSettingsPopoverProps {
  preferences: WorkspacePreferences;
  onChange: (next: WorkspacePreferences) => void;
  onClose: () => void;
}

const ALL_SECTIONS: SidebarSection[] = ["favorites", "pages"];

export function SidebarSettingsPopover({ preferences, onChange, onClose }: SidebarSettingsPopoverProps) {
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

  const toggleSection = (section: SidebarSection) => {
    const visible = preferences.sidebarSections.includes(section);
    if (visible) {
      if (preferences.sidebarSections.length === 1) return;
      onChange({ ...preferences, sidebarSections: preferences.sidebarSections.filter((item) => item !== section) });
    } else {
      onChange({ ...preferences, sidebarSections: [...preferences.sidebarSections, section] });
    }
  };

  const moveSection = (section: SidebarSection, direction: -1 | 1) => {
    const index = preferences.sidebarSections.indexOf(section);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= preferences.sidebarSections.length) return;
    const next = [...preferences.sidebarSections];
    [next[index], next[target]] = [next[target], next[index]];
    onChange({ ...preferences, sidebarSections: next });
  };

  return (
    <div className="icon-picker-panel popover sidebar-settings-popover" role="dialog" aria-label="Customize sidebar" ref={panelRef}>
      <div className="page-menu-caption">SIDEBAR SECTIONS</div>
      <ul className="section-order-list">
        {ALL_SECTIONS.map((section) => {
          const visible = preferences.sidebarSections.includes(section);
          const order = preferences.sidebarSections.indexOf(section);
          return (
            <li key={section}>
              <label className="section-order-toggle">
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={() => toggleSection(section)}
                  aria-label={`Show ${SIDEBAR_SECTION_LABELS[section]} section`}
                />
                <span>{SIDEBAR_SECTION_LABELS[section]}</span>
              </label>
              {visible && (
                <span className="section-order-arrows">
                  <button
                    type="button"
                    aria-label={`Move ${SIDEBAR_SECTION_LABELS[section]} section up`}
                    disabled={order === 0}
                    onClick={() => moveSection(section, -1)}
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${SIDEBAR_SECTION_LABELS[section]} section down`}
                    disabled={order === preferences.sidebarSections.length - 1}
                    onClick={() => moveSection(section, 1)}
                  >
                    <ArrowDown size={12} />
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="page-menu-caption">DEFAULT PAGE LAYOUT</div>
      <div className="layout-controls">
        <div className="layout-row" role="radiogroup" aria-label="Default page width">
          <span className="layout-row-label">Width</span>
          <div className="layout-options">
            {(["narrow", "normal", "wide"] as PageWidth[]).map((width) => (
              <button
                key={width}
                type="button"
                role="radio"
                aria-checked={preferences.pageWidth === width}
                className={`layout-option ${preferences.pageWidth === width ? "layout-option-active" : ""}`}
                onClick={() => onChange({ ...preferences, pageWidth: width })}
              >
                {PAGE_WIDTH_LABELS[width]}
              </button>
            ))}
          </div>
        </div>
        <div className="layout-row" role="radiogroup" aria-label="Default typography">
          <span className="layout-row-label">Text</span>
          <div className="layout-options">
            {(["compact", "comfortable", "spacious"] as Typography[]).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={preferences.typography === option}
                className={`layout-option ${preferences.typography === option ? "layout-option-active" : ""}`}
                onClick={() => onChange({ ...preferences, typography: option })}
              >
                {TYPOGRAPHY_LABELS[option]}
              </button>
            ))}
          </div>
        </div>
        <p className="layout-hint">New pages start with these settings.</p>
      </div>
    </div>
  );
}
