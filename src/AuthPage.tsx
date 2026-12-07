import { useState, type FormEvent } from "react";
import { ArrowLeft, Check, Eye, EyeOff, LoaderCircle, Lock, Mail, Moon, ShieldCheck, Sun, User } from "lucide-react";
import Bands from "./BackgroundArt";
import { createAccount, getAccount, isEmailFormat, signIn } from "./localAuth";

export type AuthMode = "signin" | "signup";

interface AuthPageProps {
  mode: AuthMode;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onBack: () => void;
  onSwitchMode: (mode: AuthMode) => void;
  onDone: (name: string) => void;
}

const passwordStrength = (password: string): { label: string; level: number } => {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;
  if (password.length >= 12 && /\d/.test(password)) score += 1;
  if (score === 0) return { label: "Too short", level: 0 };
  if (score === 1) return { label: "Weak", level: 1 };
  if (score === 2) return { label: "Okay", level: 2 };
  return { label: "Strong", level: 3 };
};

function AuthPage({ mode, theme, onToggleTheme, onBack, onSwitchMode, onDone }: AuthPageProps) {
  const isSignUp = mode === "signup";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const existingAccount = isSignUp ? getAccount() : null;
  const strength = isSignUp ? passwordStrength(password) : null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!isEmailFormat(trimmedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Passwords need at least 8 characters.");
      return;
    }

    if (isSignUp) {
      if (!name.trim()) {
        setError("Tell us what to call you.");
        return;
      }
      if (password !== confirm) {
        setError("Those passwords don't match.");
        return;
      }
      if (existingAccount && existingAccount.email === trimmedEmail.toLowerCase()) {
        setError("This browser already has an Archeon account. Try signing in instead.");
        return;
      }
      setWorking(true);
      try {
        const account = await createAccount(name, email, password);
        onDone(account.name);
      } catch {
        setError("We couldn't save your account on this device. Please try again.");
      } finally {
        setWorking(false);
      }
      return;
    }

    setWorking(true);
    try {
      const account = await signIn(email, password);
      if (!account) {
        setError("That email and password don't match an account on this device.");
        setWorking(false);
        return;
      }
      onDone(account.name);
    } catch {
      setError("Something went wrong while signing in. Please try again.");
      setWorking(false);
    }
  };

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
              <p>{isSignUp ? "Set up your local Archeon account in seconds." : "Sign in to your local workspace."}</p>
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
            {isSignUp && (
              <label className="auth-field">
                <span className="auth-field-label">Name</span>
                <span className="auth-field-control">
                  <User size={15} aria-hidden="true" />
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    placeholder="Ada Lovelace"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    aria-required="true"
                  />
                </span>
              </label>
            )}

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
                  aria-invalid={error ? "true" : undefined}
                />
              </span>
            </label>

            <label className="auth-field">
              <span className="auth-field-label">Password</span>
              <span className="auth-field-control">
                <Lock size={15} aria-hidden="true" />
                <input
                  type={showPassword ? "text" : "password"}
                  name={isSignUp ? "new-password" : "current-password"}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  placeholder={isSignUp ? "At least 8 characters" : "Your password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-required="true"
                  aria-invalid={error ? "true" : undefined}
                />
                <button
                  type="button"
                  className="auth-reveal"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </span>
            </label>

            {isSignUp && (
              <>
                {strength && password.length > 0 && (
                  <div className="auth-strength" role="status">
                    <span className={`auth-strength-bar auth-strength-level-${strength.level}`} />
                    <span className="auth-strength-text">{strength.label}</span>
                  </div>
                )}
                <label className="auth-field">
                  <span className="auth-field-label">Confirm password</span>
                  <span className="auth-field-control">
                    <Check size={15} aria-hidden="true" />
                    <input
                      type={showPassword ? "text" : "password"}
                      name="confirm-password"
                      autoComplete="new-password"
                      placeholder="Once more, to be sure"
                      value={confirm}
                      onChange={(event) => setConfirm(event.target.value)}
                      aria-required="true"
                      aria-invalid={error ? "true" : undefined}
                    />
                  </span>
                </label>
              </>
            )}

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="auth-notice" role="status">
                {notice}
              </p>
            )}

            <button type="submit" className="landing-primary-button landing-cta-large auth-submit" disabled={working}>
              {working ? (
                <>
                  <LoaderCircle size={15} className="spin" aria-hidden="true" />
                  <span>{isSignUp ? "Creating account…" : "Signing in…"}</span>
                </>
              ) : (
                <span>{isSignUp ? "Create account" : "Sign in"}</span>
              )}
            </button>
          </form>

          <div className="auth-alt">
            <p>
              {isSignUp ? "Already have an account?" : "New to Archeon?"}{" "}
              <button
                type="button"
                className="auth-alt-link"
                onClick={() => {
                  setError(null);
                  setNotice(null);
                  onSwitchMode(isSignUp ? "signin" : "signup");
                }}
              >
                {isSignUp ? "Sign in" : "Create one"}
              </button>
            </p>
          </div>

          <div className="auth-privacy">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>
              Archeon stores this account <strong>only on this device</strong>. No servers, no
              verification email, no cloud sync.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuthPage;
