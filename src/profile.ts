import { getAccount, getSessionEmail } from "./localAuth";

/**
 * Local profile & personalization. Works identically whether or not the user
 * has an account — an account only matters for future cross-device sync, so
 * profile fields are stored on this device in localStorage.
 */

export interface Profile {
  /** Display name used for the greeting and avatar; empty keeps it neutral. */
  displayName: string;
  /** Accent color used for the avatar and small personal touches. */
  accent: ProfileAccent;
  /** Whether the user wants the "What's new / tips" hint chip in the editor. */
  showTips: boolean;
}

export type ProfileAccent = "blue" | "violet" | "teal" | "amber" | "rose";

export const PROFILE_ACCENT_LABELS: Record<ProfileAccent, string> = {
  blue: "Blue",
  violet: "Violet",
  teal: "Teal",
  amber: "Amber",
  rose: "Rose",
};

export const PROFILE_ACCENT_COLORS: Record<ProfileAccent, string> = {
  blue: "#5a9dff",
  violet: "#9a7ff0",
  teal: "#35b8a0",
  amber: "#e0a44a",
  rose: "#e07a8f",
};

const PROFILE_KEY = "archeon-profile";

export const DEFAULT_PROFILE: Profile = {
  displayName: "",
  accent: "blue",
  showTips: true,
};

function sanitizeName(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim().replace(/\s+/g, " ").slice(0, 32);
  // Keep letters, spaces, apostrophes, hyphens, and common diacritics.
  return /^[\p{L}\p{M}'’ -]+$/u.test(trimmed) ? trimmed : "";
}

export function loadProfile(): Profile {
  try {
    const stored = window.localStorage.getItem(PROFILE_KEY);
    if (!stored) return { ...DEFAULT_PROFILE, displayName: accountFirstName() };
    const parsed = JSON.parse(stored) as Partial<Profile>;
    return {
      displayName: sanitizeName(parsed.displayName) || accountFirstName(),
      accent: isAccent(parsed.accent) ? parsed.accent : DEFAULT_PROFILE.accent,
      showTips: typeof parsed.showTips === "boolean" ? parsed.showTips : DEFAULT_PROFILE.showTips,
    };
  } catch {
    return { ...DEFAULT_PROFILE, displayName: accountFirstName() };
  }
}

export function saveProfile(profile: Profile) {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Storage may be unavailable; the profile simply won't persist.
  }
}

/** Name stored with a local account, if any, used until the user picks one. */
function accountFirstName(): string {
  const account = getAccount();
  const signedIn = account && getSessionEmail();
  if (signedIn && account?.name) {
    return account.name.split(" ")[0] ?? "";
  }
  return "";
}

function isAccent(value: unknown): value is ProfileAccent {
  return typeof value === "string" && value in PROFILE_ACCENT_LABELS;
}
