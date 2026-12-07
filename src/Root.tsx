import { useCallback, useEffect, useState } from "react";
import App from "./App";
import AuthPage, { type AuthMode } from "./AuthPage";
import LandingPage from "./LandingPage";
import { getSignedInAccount } from "./localAuth";
import { loadThemeMode, saveThemeMode, type ThemeMode } from "./themeMode";

type View = "landing" | "auth" | "app";

function systemTheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function Root() {
  const [view, setView] = useState<View>(() => (getSignedInAccount() ? "app" : "landing"));
  const [authMode, setAuthMode] = useState<AuthMode>("signup");
  const [user, setUser] = useState<string | null>(() => getSignedInAccount()?.name ?? null);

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

  const changeThemeMode = useCallback((mode: ThemeMode) => {
    setThemeMode(mode);
    saveThemeMode(mode);
    setTheme(mode === "system" ? systemTheme() : mode);
  }, []);

  const enterApp = useCallback((name?: string) => {
    if (name !== undefined) setUser(name);
    setView("app");
  }, []);

  if (view === "landing") {
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={() => changeThemeMode(theme === "light" ? "dark" : "light")}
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
        onToggleTheme={() => changeThemeMode(theme === "light" ? "dark" : "light")}
        onBack={() => setView("landing")}
        onSwitchMode={setAuthMode}
        onDone={(name) => enterApp(name)}
      />
    );
  }

  return (
    <App
      theme={theme}
      themeMode={themeMode}
      onChangeThemeMode={changeThemeMode}
      userName={user}
      onSignOut={() => {
        setUser(null);
        setView("landing");
      }}
    />
  );
}

export default Root;
