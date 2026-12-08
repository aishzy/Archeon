/**
 * Local profile helpers. Archeon accounts are real Dexie Cloud logins
 * (email + OTP — no passwords), so nothing account-like is stored locally
 * anymore. What remains here is the legacy local-account cleanup (the
 * pre-cloud auth stored a fake account + session in localStorage) and the
 * email-format check shared by the auth forms.
 */

const ACCOUNT_KEY = "archeon-account";
const SESSION_KEY = "archeon-session";

/** Remove the legacy fake-account keys once on load. */
export function clearLegacyAccount(): void {
  try {
    window.localStorage.removeItem(ACCOUNT_KEY);
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function isEmailFormat(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
