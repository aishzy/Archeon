export type ThemeMode = "light" | "dark" | "system";

const STORAGE_KEY = "archeon-theme-mode";

export function loadThemeMode(): ThemeMode {
  try {
    // Migrate the legacy two-value key so existing users keep their choice.
    const legacy = window.localStorage.getItem("archeon-theme");
    const saved = window.localStorage.getItem(STORAGE_KEY) ?? legacy;
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
  } catch {
    // Storage unavailable; fall back to system.
  }
  return "system";
}

export function saveThemeMode(mode: ThemeMode) {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
    // Keep the legacy key in sync so older code paths see the same state.
    window.localStorage.setItem("archeon-theme", mode === "system" ? "" : mode);
  } catch {
    // Ignore write failures.
  }
}
