import { useEffect, useRef, useState } from "react";
import { Check, CloudOff, Cloud, Palette, Sun, Moon, Monitor, RefreshCw, User, X, HardDriveDownload, FolderUp, FolderDown } from "lucide-react";
import type { ThemeMode } from "./themeMode";
import {
  PROFILE_ACCENT_COLORS,
  PROFILE_ACCENT_LABELS,
  type Profile,
  type ProfileAccent,
} from "./profile";
import { database, type Page } from "./database";
import { useSyncStatus, type SyncStatus } from "./syncStatus";
import {
  downloadBackup,
  readBackupFile,
  uploadBackupToDrive,
  listDriveBackups,
  downloadDriveBackup,
  type DriveBackupSummary,
} from "./backup";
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

  // --- Local backup + manual Google Drive sync state ---
  const [driveToken, setDriveToken] = useState("");
  const [backupBusy, setBackupBusy] = useState<null | "download" | "upload" | "restore" | "list">(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [driveBackups, setDriveBackups] = useState<DriveBackupSummary[] | null>(null);
  const restoreFileRef = useRef<HTMLInputElement | null>(null);

  async function runBackupAction(kind: "download" | "upload" | "restore" | "list", action: () => Promise<void>) {
    setBackupBusy(kind);
    setBackupError(null);
    setBackupMessage(null);
    try {
      await action();
    } catch (error) {
      setBackupError(error instanceof Error ? error.message : "Backup action failed. Try again.");
    } finally {
      setBackupBusy(null);
    }
  }

  async function handleBackupDownload() {
    await runBackupAction("download", async () => {
      const pages = await database.pages.toArray();
      if (!pages.length) {
        setBackupError("Nothing to back up yet — create a page first.");
        return;
      }
      await downloadBackup(pages);
      setBackupMessage(`Saved ${pages.length} ${pages.length === 1 ? "page" : "pages"} to your device.`);
    });
  }

  async function handleDriveUpload() {
    const token = driveToken.trim();
    if (!token) return;
    await runBackupAction("upload", async () => {
      const pages = await database.pages.toArray();
      if (!pages.length) {
        setBackupError("Nothing to back up yet — create a page first.");
        return;
      }
      const name = await uploadBackupToDrive(pages, token);
      setBackupMessage(`Uploaded “${name}” to Google Drive → Archeon backups.`);
      setDriveBackups(null); // force a re-list next time
    });
  }

  async function handleDriveList() {
    const token = driveToken.trim();
    if (!token) return;
    await runBackupAction("list", async () => {
      const backups = await listDriveBackups(token);
      setDriveBackups(backups);
      if (!backups.length) setBackupMessage("No Archeon backups in Drive yet.");
    });
  }

  async function handleDriveRestore(fileId: string, name: string) {
    const token = driveToken.trim();
    if (!token || !fileId) return;
    await runBackupAction("restore", async () => {
      const backup = await downloadDriveBackup(token, fileId);
      await applyBackup(backup.pages, `Restored ${backup.pages.length} ${backup.pages.length === 1 ? "page" : "pages"} from “${name}”.`);
    });
  }

  async function handleRestoreFile(file: File) {
    await runBackupAction("restore", async () => {
      const backup = await readBackupFile(file);
      await applyBackup(backup.pages, `Restored ${backup.pages.length} ${backup.pages.length === 1 ? "page" : "pages"} from your backup file.`);
    });
  }

  async function applyBackup(pages: Page[], message: string) {
    await database.transaction("rw", database.pages, async () => {
      await database.pages.clear();
      await database.pages.bulkPut(pages);
    });
    setBackupMessage(message + " Existing pages were replaced.");
  }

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
                Signed in as <strong>{account}</strong> — your account lives in the cloud; your notes stay local either way.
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

          <section className="settings-section" aria-label="Backup">
            <h3 className="settings-section-title"><HardDriveDownload size={13} aria-hidden="true" /> Backup</h3>
            <div className="settings-backup-actions">
              <button
                type="button"
                className="settings-backup-button"
                onClick={handleBackupDownload}
                disabled={backupBusy !== null}
              >
                <HardDriveDownload size={13} aria-hidden="true" />
                {backupBusy === "download" ? "Saving…" : "Save backup file"}
              </button>
              <button
                type="button"
                className="settings-backup-button"
                onClick={() => restoreFileRef.current?.click()}
                disabled={backupBusy !== null}
              >
                <FolderDown size={13} aria-hidden="true" />
                {backupBusy === "restore" ? "Restoring…" : "Restore from file"}
              </button>
              <input
                ref={restoreFileRef}
                type="file"
                accept="application/json,.json"
                className="settings-backup-file-input"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = ""; // allow re-selecting the same file
                  if (file) void handleRestoreFile(file);
                }}
              />
            </div>
            {backupMessage && <p className="settings-sync-alert settings-sync-alert-info">{backupMessage}</p>}
            {backupError && <p className="settings-sync-alert settings-sync-alert-error">{backupError}</p>}

            <div className="settings-backup-drive">
              <span className="settings-field-label">Google Drive — manual sync</span>
              <div className="settings-backup-drive-row">
                <input
                  type="password"
                  value={driveToken}
                  placeholder="Paste a Google access token"
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(event) => {
                    setDriveToken(event.target.value);
                    setDriveBackups(null);
                  }}
                />
                <button
                  type="button"
                  onClick={handleDriveUpload}
                  disabled={backupBusy !== null || !driveToken.trim()}
                >
                  <FolderUp size={13} aria-hidden="true" />
                  {backupBusy === "upload" ? "Uploading…" : "Sync now"}
                </button>
                <button
                  type="button"
                  className="settings-backup-link"
                  onClick={handleDriveList}
                  disabled={backupBusy !== null || !driveToken.trim()}
                >
                  {backupBusy === "list" ? "Loading…" : "Browse Drive backups"}
                </button>
              </div>
              {driveBackups && driveBackups.length > 0 && (
                <ul className="settings-backup-list">
                  {driveBackups.map((item) => (
                    <li key={item.id}>
                      <span className="settings-backup-name">{item.name}</span>
                      <button
                        type="button"
                        onClick={() => void handleDriveRestore(item.id, item.name)}
                        disabled={backupBusy !== null}
                      >
                        {backupBusy === "restore" ? "Restoring…" : "Restore"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="settings-hint settings-sync-note">
                Get a token at developers.google.com/oauthplayground (scope: Drive). Manual only — Archeon
                never stores it.
              </p>
            </div>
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
