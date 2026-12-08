import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { ArrowLeft, BookOpen, HardDrive, ShieldCheck } from "lucide-react";
import App from "./App";
import AuthPage, { type AuthMode } from "./AuthPage";
import Bands from "./BackgroundArt";
import LandingPage from "./LandingPage";
import { clearDemoDatabase } from "./demoWorkspace";
import { clearLegacyAccount } from "./localAuth";
import { database } from "./database";
import { loadThemeMode, saveThemeMode, type ThemeMode } from "./themeMode";
import { initSyncObserver, useSyncStatus } from "./syncStatus";
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
  setupWorkspaceDatabase,
  type WorkspaceMode,
} from "./workspace";

type View = "landing" | "auth" | "onboard" | "app";

function systemTheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function Root() {
  const [view, setView] = useState<View>(() => {
    // Drop the legacy fake-account keys; the only real account is the
    // Dexie Cloud login (settings → Sync / the auth page).
    clearLegacyAccount();
    // Always open on the landing page; returning users resume from there.
    return "landing";
  });
  // A previously-created workspace on this device lets the landing page
  // offer "Open your workspace" instead of a fresh setup.
  const [hasWorkspace, setHasWorkspace] = useState(() => {
    const workspace = loadWorkspaceState();
    return !!workspace && workspace.mode !== "demo";
  });
  const [authMode, setAuthMode] = useState<AuthMode>("signup");
  const [user, setUser] = useState<string | null>(null);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode | null>(
    () => loadWorkspaceState()?.mode ?? null,
  );
  // The real account is the Dexie Cloud login; mirror its email for App.
  const sync = useSyncStatus();
  useEffect(() => {
    setUser((current) => (sync.signedIn ? (sync.email ?? current) : current));
  }, [sync.signedIn, sync.email]);

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => loadThemeMode());
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const mode = loadThemeMode();
    return mode === "system" ? systemTheme() : mode;
  });

  useEffect(() => {
    if (themeMode !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => setTheme(systemTheme());
    media.addEventListener("change", onChange);
    setTheme(systemTheme());
    return () => media.removeEventListener("change", onChange);
  }, [themeMode]);

  // Keep the DOM attribute in sync for every view, so the landing, auth, and
  // onboarding screens pick up the same light/dark styling as the workspace.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Track Dexie Cloud sync state once for the whole app (Settings → Sync).
  useEffect(() => initSyncObserver(), []);

  const changeThemeMode = useCallback((mode: ThemeMode) => {
    setThemeMode(mode);
    saveThemeMode(mode);
    setTheme(mode === "system" ? systemTheme() : mode);
  }, []);

  /** "Explore Archeon" — open the app in a throwaway demo session. */
  const exploreDemo = useCallback(() => {
    setWorkspaceMode("demo");
    setView("app");
  }, []);

  /** Leave the demo: return to the landing page and drop the demo data. */
  const exitDemo = useCallback(() => {
    setWorkspaceMode(null);
    void clearDemoDatabase();
    setView("landing");
  }, []);

  /** "Get Started" — choose how the new workspace should be set up. */
  const startGetStarted = useCallback(() => {
    setView("onboard");
  }, []);

  /** Returning user: re-open the existing workspace on this device. */
  const resumeWorkspace = useCallback(() => {
    setWorkspaceMode(loadWorkspaceState()?.mode ?? "fresh");
    setView("app");
  }, []);

  const completeOnboarding = useCallback(async (mode: "fresh" | "sample") => {
    // Reset the database BEFORE entering the app, so the workspace loads
    // exactly what was chosen — never a leftover from an earlier session.
    try {
      await setupWorkspaceDatabase(mode);
    } catch {
      // Seeding is best-effort; the workspace still opens (possibly empty).
    }
    saveWorkspaceState({ mode, startedAt: Date.now() });
    setWorkspaceMode(mode);
    setHasWorkspace(true);
    setView("app");
  }, []);

  if (view === "landing") {
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={() => changeThemeMode(theme === "light" ? "dark" : "light")}
        onEnter={exploreDemo}
        onGetStarted={startGetStarted}
        onResume={hasWorkspace ? resumeWorkspace : undefined}
        onSignUp={() => {
          setAuthMode("signup");
          setView("auth");
        }}
        onSignIn={() => {
          setAuthMode("signin");
          setView("auth");
        }}
      />
    );
  }

  if (view === "auth") {
    return (
      <AuthPage
        mode={authMode}
        theme={theme}
        onToggleTheme={() => changeThemeMode(theme === "light" ? "dark" : "light")}
        onBack={() => setView("landing")}
        onSwitchMode={setAuthMode}
        onDone={() => {
          // Signed in (and initial sync fetched any existing pages):
          // the cloud user is the real account; go straight into the app.
          saveWorkspaceState({ mode: "fresh", startedAt: Date.now() });
          setWorkspaceMode("fresh");
          setHasWorkspace(true);
          setView("app");
        }}
      />
    );
  }

  if (view === "onboard") {
    return (
      <OnboardingScreen
        theme={theme}
        onChoose={completeOnboarding}
        onBack={() => setView("landing")}
      />
    );
  }

  return (
    <App
      theme={theme}
      themeMode={themeMode}
      onChangeThemeMode={changeThemeMode}
      userName={user}
      workspaceMode={workspaceMode}
      onWorkspaceModeChange={(mode) => {
        setWorkspaceMode(mode);
        if (mode === null) {
          clearWorkspaceState();
          setHasWorkspace(false);
        } else {
          saveWorkspaceState({ mode, startedAt: Date.now() });
          setHasWorkspace(true);
        }
      }}
      onExitDemo={exitDemo}
      onSignOut={() => {
        setUser(null);
        // Sign out of the cloud account too, so sync stops on this device.
        void database.cloud.logout().catch(() => {});
        setView("landing");
      }}
    />
  );
}

interface OnboardingScreenProps {
  theme: "light" | "dark";
  onChoose: (mode: "fresh" | "sample") => void;
  onBack: () => void;
}

function OnboardingScreen({ theme, onChoose, onBack }: OnboardingScreenProps) {
  return (
    <div className="auth-page">
      <Bands className="landing-bg" animated theme={theme} />
      <div className="auth-shell" role="main">
        <button type="button" className="auth-back-button" onClick={onBack}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back</span>
        </button>
        <div className="auth-card onboarding-card">
          <div className="auth-card-head">
            <span className="landing-brand-mark auth-brand-mark" aria-hidden="true" />
            <div className="auth-card-title">
              <h1>Set up your workspace</h1>
              <p>How would you like to begin? You can always add or remove pages later.</p>
            </div>
          </div>
          <div className="onboarding-options">
            <button type="button" className="onboarding-option" onClick={() => onChoose("fresh")}>
              <span className="onboarding-option-icon"><HardDrive size={18} aria-hidden="true" /></span>
              <span className="onboarding-option-copy">
                <strong>Start fresh</strong>
                <span>An empty workspace, no pages to start. Home is always one click away. Clean slate, your own ideas.</span>
              </span>
            </button>
            <button type="button" className="onboarding-option" onClick={() => onChoose("sample")}>
              <span className="onboarding-option-icon"><BookOpen size={18} aria-hidden="true" /></span>
              <span className="onboarding-option-copy">
                <strong>Start with sample pages</strong>
                <span>Includes the guided pages and example notes — great for seeing how Archeon works.</span>
              </span>
            </button>
          </div>
          <div className="auth-privacy">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>
              No account needed — your notes stay on this device. Sign in later only if you want
              to sync across devices.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Root;
