export type SidebarSection = "favorites" | "pages";

export const SIDEBAR_SECTION_LABELS: Record<SidebarSection, string> = {
  favorites: "Favorites",
  pages: "Your pages",
};

export interface WorkspacePreferences {
  /** Which sidebar sections are visible, in display order. */
  sidebarSections: SidebarSection[];
  /** Default layout applied to pages without their own layout settings. */
  pageWidth: PageWidth;
  typography: Typography;
}

export type PageWidth = "narrow" | "normal" | "wide";
export type Typography = "compact" | "comfortable" | "spacious";

export const PAGE_WIDTH_LABELS: Record<PageWidth, string> = {
  narrow: "Narrow",
  normal: "Normal",
  wide: "Wide",
};

export const TYPOGRAPHY_LABELS: Record<Typography, string> = {
  compact: "Compact",
  comfortable: "Comfortable",
  spacious: "Spacious",
};

export const DEFAULT_PREFERENCES: WorkspacePreferences = {
  sidebarSections: ["favorites", "pages"],
  pageWidth: "normal",
  typography: "comfortable",
};

const STORAGE_KEY = "archeon-preferences";

export function loadPreferences(): WorkspacePreferences {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(stored) as Partial<WorkspacePreferences>;
    return {
      sidebarSections: Array.isArray(parsed.sidebarSections) && parsed.sidebarSections.length > 0
        ? parsed.sidebarSections.filter((section): section is SidebarSection =>
            Object.keys(SIDEBAR_SECTION_LABELS).includes(section))
        : DEFAULT_PREFERENCES.sidebarSections,
      pageWidth: Object.keys(PAGE_WIDTH_LABELS).includes(parsed.pageWidth as PageWidth)
        ? (parsed.pageWidth as PageWidth)
        : DEFAULT_PREFERENCES.pageWidth,
      typography: Object.keys(TYPOGRAPHY_LABELS).includes(parsed.typography as Typography)
        ? (parsed.typography as Typography)
        : DEFAULT_PREFERENCES.typography,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(preferences: WorkspacePreferences) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // Storage may be unavailable; preferences simply won't persist.
  }
}
