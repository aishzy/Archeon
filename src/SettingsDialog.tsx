import { useEffect, useRef, useState } from "react";
import { Check, Palette, Sun, Moon, Monitor, User, X } from "lucide-react";
import type { ThemeMode } from "./themeMode";
import {
  PROFILE_ACCENT_COLORS,
  PROFILE_ACCENT_LABELS,
  type Profile,
  type ProfileAccent,
} from "./profile";

interface SettingsDialogProps {
  profile: Profile;
  onChangeProfile: (next: Profile) => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  userName: string | null;
  onClose: () => void;
}

const ACCENTS = Object.keys(PROFILE_ACCENT_LABELS) as ProfileAccent[];

export function SettingsDialog({
  profile,
  onChangeProfile,
  themeMode,
  onChangeThemeMode,
  userName,
  onClose,
}: SettingsDialogProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState(profile.displayName);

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

  const commitName = () => {
    const next = name.trim().replace(/\s+/g, " ").slice(0, 32);
    if (next !== profile.displayName) {
      onChangeProfile({ ...profile, displayName: next });
    }
  };

  const account = userName?.trim() || null;
  const initial = (profile.displayName || account || "A").charAt(0).toUpperCase();
  const accent = PROFILE_ACCENT_COLORS[profile.accent];

  return (
    <div
      className="quick-switcher-overlay settings-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="settings-dialog" role="dialog" aria-modal="true" aria-label="Settings">
        <div className="settings-head">
          <h2>Settings</h2>
          <button type="button" ref={closeRef} className="icon-button" aria-label="Close settings" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="settings-body">
          <section className="settings-section" aria-label="Profile">
            <h3 className="settings-section-title"><User size={13} aria-hidden="true" /> Profile</h3>
            <div className="settings-profile-row">
              <span className="settings-avatar" style={{ color: accent, borderColor: `${accent}55`, background: `${accent}14` }}>
                {initial}
              </span>
              <label className="settings-field">
                <span className="settings-field-label">Display name</span>
                <input
                  ref={nameRef}
                  type="text"
                  value={name}
                  placeholder={account ?? "What should we call you?"}
                  maxLength={32}
                  spellCheck={false}
                  onChange={(event) => setName(event.target.value)}
                  onBlur={commitName}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      commitName();
                    }
                  }}
                />
              </label>
            </div>
            {account && (
              <p className="settings-hint">
                Signed in as <strong>{account}</strong> — sync is optional; your notes stay local either way.
              </p>
            )}
            {!account && (
              <p className="settings-hint">
                Using Archeon locally — no account. Your notes and settings stay on this device.
              </p>
            )}
          </section>

          <section className="settings-section" aria-label="Appearance">
            <h3 className="settings-section-title"><Palette size={13} aria-hidden="true" /> Appearance</h3>
            <div className="settings-theme-row" role="radiogroup" aria-label="Theme">
              {([["light", "Light", Sun], ["dark", "Dark", Moon], ["system", "System", Monitor]] as const).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={themeMode === mode}
                  className={`settings-theme-option ${themeMode === mode ? "settings-theme-option-active" : ""}`}
                  onClick={() => onChangeThemeMode(mode as ThemeMode)}
                >
                  <Icon size={14} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
            <div className="settings-accent-row" role="radiogroup" aria-label="Accent color">
              {ACCENTS.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={profile.accent === option}
                  aria-label={`${PROFILE_ACCENT_LABELS[option]} accent`}
                  title={`${PROFILE_ACCENT_LABELS[option]} accent`}
                  className={`settings-accent-dot ${profile.accent === option ? "settings-accent-dot-active" : ""}`}
                  style={{ background: PROFILE_ACCENT_COLORS[option] }}
                  onClick={() => onChangeProfile({ ...profile, accent: option })}
                >
                  {profile.accent === option && <Check size={11} aria-hidden="true" />}
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="settings-foot">
          <span>Preferences are saved on this device.</span>
        </div>
      </div>
    </div>
  );
}
