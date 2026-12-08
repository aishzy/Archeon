import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, LoaderCircle, Mail, Moon, ShieldCheck, Sun } from "lucide-react";
import type { DXCUserInteraction } from "dexie-cloud-addon";
import Bands from "./BackgroundArt";
import { database } from "./database";
import { isEmailFormat } from "./localAuth";

export type AuthMode = "signin" | "signup";

interface AuthPageProps {
  mode: AuthMode;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onBack: () => void;
  onSwitchMode: (mode: AuthMode) => void;
  /** Called once the user is signed in and their synced pages have arrived. */
  onDone: () => void;
}

/**
 * Real cross-device sign in / sign up, backed by Dexie Cloud (email + OTP —
 * no passwords: accounts live in the cloud, so the same email works on every
 * device). After a successful sign-in we wait for the initial sync so
 * the workspace opens with the user's existing pages instead of onboarding.
 */
function AuthPage({ mode, theme, onToggleTheme, onBack, onSwitchMode, onDone }: AuthPageProps) {
  const isSignUp = mode === "signup";
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [interaction, setInteraction] = useState<DXCUserInteraction | null>(null);
  const [stage, setStage] = useState<"email" | "otp" | "syncing">("email");
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  // Dexie Cloud asks for follow-up input (the OTP code from the sign-in email)
  // after login() is called; we render it ourselves (customLoginGui).
  useEffect(() => {
    const sub = database.cloud.userInteraction.subscribe((value) => {
      setInteraction(value ?? null);
      if (value && "otp" in value.fields) {
        setStage("otp");
        setWorking(false);
      }
    });
    return () => sub.unsubscribe();
  }, []);

  // Sign-in is complete when a user login lands; then wait for the first sync
  // so a returning user's pages are present before the workspace opens.
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    const sub = database.cloud.currentUser.subscribe((user) => {
      if (!user?.isLoggedIn) return;
      setStage("syncing");
      cleanup?.();
      const state = database.cloud.syncState.value;
      const finish = () => doneRef.current();
      if (state?.phase === "in-sync") {
        finish();
        return;
      }
      const syncSub = database.cloud.events.syncComplete.subscribe(finish);
      // Don't hang forever if the network is slow — fall through after 20s.
      const timer = window.setTimeout(finish, 20_000);
      cleanup = () => {
        syncSub.unsubscribe();
        window.clearTimeout(timer);
      };
    });
    return () => {
      sub.unsubscribe();
      cleanup?.();
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (stage === "otp" && interaction && "onSubmit" in interaction) {
      if (!otp.trim()) return;
      try {
        setWorking(true);
        await interaction.onSubmit({ otp: otp.trim() });
        // currentUser listener takes over from here.
      } catch (err) {
        setError(err instanceof Error ? err.message : "That code didn't work. Try again.");
      } finally {
        setWorking(false);
      }
      return;
    }

    const trimmedEmail = email.trim();
    if (!isEmailFormat(trimmedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    setWorking(true);
    try {
      // New email → the account is created on first sign-in; no separate
      // sign-up API exists (or is needed) — an OTP email is sent either way.
      await database.cloud.login({ email: trimmedEmail });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start sign-in. Try again.");
      setWorking(false);
    }
  };

  const alerts = stage === "syncing" ? [] : (interaction?.alerts ?? []);
  const otpLabel =
    interaction && "otp" in interaction.fields && interaction.fields.otp.label
      ? interaction.fields.otp.label
      : "One-time code";

  return (
    <div className="auth-page">
      <Bands className="landing-bg" animated />
      <div className="auth-shell" role="main">
        <button type="button" className="auth-back-button" onClick={onBack}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back</span>
        </button>

        <div className="auth-card">
          <div className="auth-card-head">
            <span className="landing-brand-mark auth-brand-mark" aria-hidden="true" />
            <div className="auth-card-title">
              <h1>{isSignUp ? "Create your account" : "Welcome back"}</h1>
              <p>
                {isSignUp
                  ? "One email is all it takes — we'll send you a login code."
                  : "Enter your email and we'll send you a login code."}
              </p>
            </div>
            <button
              type="button"
              className="landing-ghost-button auth-theme-toggle"
              onClick={onToggleTheme}
              aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
              aria-pressed={theme === "dark"}
            >
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="auth-form">
            {stage === "email" && (
              <label className="auth-field">
                <span className="auth-field-label">Email</span>
                <span className="auth-field-control">
                  <Mail size={15} aria-hidden="true" />
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    aria-required="true"
                    disabled={working}
                    aria-invalid={error ? "true" : undefined}
                  />
                </span>
              </label>
            )}

            {stage === "otp" && (
              <label className="auth-field">
                <span className="auth-field-label">{otpLabel}</span>
                <span className="auth-field-control">
                  <Mail size={15} aria-hidden="true" />
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    name="otp"
                    placeholder="6-digit code"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value)}
                    aria-required="true"
                    autoFocus
                    disabled={working}
                    aria-invalid={error ? "true" : undefined}
                  />
                </span>
              </label>
            )}

            {stage === "syncing" && (
              <div className="auth-syncing" role="status">
                <LoaderCircle size={16} className="spin" aria-hidden="true" />
                <span>Fetching your pages from the cloud…</span>
              </div>
            )}

            {alerts.map((alert, index) => (
              <p key={index} className={`auth-notice auth-alert-${alert.type}`}>
                {Object.entries(alert.messageParams ?? {}).reduce(
                  (text, [param, value]) => text.replaceAll(`{${param}}`, value),
                  alert.message,
                )}
              </p>
            ))}

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            {stage !== "syncing" && (
              <button
                type="submit"
                className="landing-primary-button landing-cta-large auth-submit"
                disabled={working || (stage === "otp" ? !otp.trim() : !email.trim())}
              >
                {working ? (
                  <>
                    <LoaderCircle size={15} className="spin" aria-hidden="true" />
                    <span>{stage === "otp" ? "Verifying…" : "Sending code…"}</span>
                  </>
                ) : (
                  <span>Send my code</span>
                )}
              </button>
            )}
          </form>

          {stage === "email" && (
            <div className="auth-alt">
              <p>
                {isSignUp ? "Already have an account?" : "New to Archeon?"}{" "}
                <button
                  type="button"
                  className="auth-alt-link"
                  onClick={() => {
                    setError(null);
                    onSwitchMode(isSignUp ? "signin" : "signup");
                  }}
                >
                  {isSignUp ? "Sign in" : "Create one"}
                </button>
              </p>
            </div>
          )}

          <div className="auth-privacy">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>
              {stage === "syncing" ? (
                <>
                  You're signed in — Archeon is bringing your pages to this device. Your notes
                  still live <strong>locally</strong> and stay usable offline.
                </>
              ) : (
                <>
                  No passwords. Your account lives in the cloud, so the <strong>same email works
                  on every device</strong> — sign in there to sync your pages. Archeon otherwise
                  works fully offline.
                </>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuthPage;
