import { useEffect, useRef, useState } from "react";
import { Check, CloudOff, Cloud, Palette, Sun, Moon, Monitor, RefreshCw, User, X } from "lucide-react";
import type { ThemeMode } from "./themeMode";
import {
  PROFILE_ACCENT_COLORS,
  PROFILE_ACCENT_LABELS,
  type Profile,
  type ProfileAccent,
} from "./profile";
import { database } from "./database";
import { useSyncStatus, type SyncStatus } from "./syncStatus";
import type { DXCUserInteraction } from "dexie-cloud-addon";
interface SettingsDialogProps {
  profile: Profile;
  onChangeProfile: (next: Profile) => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  userName: string | null;
  onClose: () => void;
}

const ACCENTS = Object.keys(PROFILE_ACCENT_LABELS) as ProfileAccent[];

const SYNC_STATUS_LABELS: Record<SyncStatus, string> = {
  disabled: "Not set up",
  "signed-out": "Signed out — local only",
  connecting: "Connecting…",
  syncing: "Syncing…",
  online: "Synced",
  error: "Sync error",
};

const SYNC_STATUS_HINTS: Record<SyncStatus, string> = {
  disabled: "Cloud sync isn't configured for this build yet.",
  "signed-out": "Your notes are saved on this device. Sign in to sync them across devices.",
  connecting: "Reaching the sync service…",
  syncing: "Uploading and downloading your latest changes…",
  online: "Your pages stay local and are mirrored to your account.",
  error: "Sync couldn't finish — changes remain saved locally.",
};

function syncIconFor(status: SyncStatus) {
  switch (status) {
    case "online":
    case "syncing":
      return <Cloud size={13} aria-hidden="true" />;
    default:
      return <CloudOff size={13} aria-hidden="true" />;
  }
}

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
  const [email, setEmail] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginPending, setLoginPending] = useState(false);
  const [interaction, setInteraction] = useState<DXCUserInteraction | null>(null);
  const [otp, setOtp] = useState("");
  const sync = useSyncStatus();

  async function handleSyncSignIn(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setLoginError(null);
    setLoginPending(true);
    try {
      await database.cloud.login({ email: trimmed });
      setEmail("");
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Could not start sign-in. Try again.");
    } finally {
      setLoginPending(false);
    }
  }

  async function handleSyncSignOut() {
    setLoginError(null);
    try {
      await database.cloud.logout();
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  // Dexie Cloud asks for follow-up input (OTP code from the sign-in email)
  // after login() is called; we render it ourselves (customLoginGui).
  useEffect(() => {
    const sub = database.cloud.userInteraction.subscribe((interaction) => {
      setInteraction(interaction ?? null);
      if (!interaction) setOtp("");
    });
    return () => sub.unsubscribe();
  }, []);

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

          <section className="settings-section" aria-label="Sync">
            <h3 className="settings-section-title"><RefreshCw size={13} aria-hidden="true" /> Sync</h3>
            <div className="settings-sync-status" data-status={sync.status}>
              <span className="settings-sync-indicator" aria-hidden="true">
                {sync.status === "connecting" || sync.status === "syncing" ? (
                  <RefreshCw size={13} className="settings-sync-spin" />
                ) : (
                  syncIconFor(sync.status)
                )}
              </span>
              <span className="settings-sync-label">{SYNC_STATUS_LABELS[sync.status]}</span>
            </div>
            <p className="settings-hint">{SYNC_STATUS_HINTS[sync.status]}</p>
            {sync.status === "error" && sync.lastError && (
              <p className="settings-sync-error">{sync.lastError}</p>
            )}
            {sync.signedIn ? (
              <div className="settings-sync-account">
                <span className="settings-sync-email">{sync.email ?? "Signed in"}</span>
                <button type="button" className="settings-sync-signout" onClick={handleSyncSignOut}>
                  Sign out of sync
                </button>
              </div>
            ) : interaction ? (
              <div className="settings-sync-interaction">
                <p className="settings-sync-interaction-title">{interaction.title}</p>
                {interaction.alerts?.map((alert, index) => (
                  <p
                    key={index}
                    className={`settings-sync-alert settings-sync-alert-${alert.type}`}
                  >
                    {Object.entries(alert.messageParams).reduce(
                      (text, [param, value]) => text.replaceAll(`{${param}}`, value),
                      alert.message,
                    )}
                  </p>
                ))}
                {"otp" in interaction.fields && (
                  <form
                    className="settings-sync-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if ("onSubmit" in interaction) {
                        interaction.onSubmit({ otp });
                      }
                    }}
                  >
                    <label className="settings-field">
                      <span className="settings-field-label">
                        {"otp" in interaction.fields ? interaction.fields.otp.label || "One-time code" : "Code"}
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={otp}
                        placeholder="6-digit code"
                        spellCheck={false}
                        onChange={(event) => setOtp(event.target.value)}
                        autoFocus
                      />
                    </label>
                    <button type="submit" disabled={!otp.trim()}>
                      {interaction.submitLabel || "Verify"}
                    </button>
                  </form>
                )}
                {"options" in interaction && interaction.options?.length ? (
                  <div className="settings-sync-options">
                    {interaction.options.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className="settings-sync-option"
                        onClick={() => {
                          if ("onSubmit" in interaction) {
                            interaction.onSubmit({ [option.name]: option.value });
                          }
                        }}
                      >
                        {option.displayName}
                      </button>
                    ))}
                  </div>
                ) : null}
                <button
                  type="button"
                  className="settings-sync-cancel"
                  onClick={() => {
                    if ("onCancel" in interaction) interaction.onCancel();
                    setInteraction(null);
                    setOtp("");
                  }}
                >
                  {interaction.cancelLabel || "Cancel"}
                </button>
              </div>
            ) : sync.status !== "disabled" ? (
              <form className="settings-sync-form" onSubmit={handleSyncSignIn}>
                <label className="settings-field">
                  <span className="settings-field-label">Email</span>
                  <input
                    type="email"
                    value={email}
                    placeholder="you@example.com"
                    autoComplete="email"
                    spellCheck={false}
                    disabled={loginPending}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
                <button type="submit" disabled={loginPending || !email.trim()}>
                  {loginPending ? "Sending…" : "Sign in to sync"}
                </button>
              </form>
            ) : null}
            {loginError && <p className="settings-sync-error">{loginError}</p>}
            <p className="settings-hint settings-sync-note">
              Archeon works fully offline — sync is opt-in, like Obsidian. Sign in only if you want your
              pages on your other devices.
            </p>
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
