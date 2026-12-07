import { useCallback, useState } from "react";
import App from "./App";
import AuthPage, { type AuthMode } from "./AuthPage";
import LandingPage from "./LandingPage";
import { getSignedInAccount } from "./localAuth";

type View = "landing" | "auth" | "app";

function Root() {
  const [view, setView] = useState<View>(() => (getSignedInAccount() ? "app" : "landing"));
  const [authMode, setAuthMode] = useState<AuthMode>("signup");
  const [user, setUser] = useState<string | null>(() => getSignedInAccount()?.name ?? null);

  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = window.localStorage.getItem("archeon-theme");
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  });

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === "light" ? "dark" : "light"));
  }, []);

  const enterApp = useCallback((name?: string) => {
    if (name !== undefined) setUser(name);
    setView("app");
  }, []);

  if (view === "landing") {
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onEnter={() => enterApp()}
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
        onToggleTheme={toggleTheme}
        onBack={() => setView("landing")}
        onSwitchMode={setAuthMode}
        onDone={(name) => enterApp(name)}
      />
    );
  }

  return (
    <App
      theme={theme}
      onToggleTheme={toggleTheme}
      userName={user}
      onSignOut={() => {
        setUser(null);
        setView("landing");
      }}
    />
  );
}

export default Root;
