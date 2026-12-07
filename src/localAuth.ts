/**
 * Local-only account helpers. Archeon is a local-first prototype, so accounts
 * and sessions live entirely on this device (localStorage). There is no server,
 * no cloud, and no sign-in required to use the workspace.
 */

export interface LocalAccount {
  name: string;
  email: string;
  passHash: string;
  createdAt: number;
}

const ACCOUNT_KEY = "archeon-account";
const SESSION_KEY = "archeon-session";

function fallbackHash(value: string): string {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) | 0;
  }
  return `local:${(hash >>> 0).toString(36)}`;
}

export async function hashPassword(password: string): Promise<string> {
  const normalized = `archeon::${password.trim()}`;
  if (globalThis.crypto?.subtle) {
    try {
      const data = new TextEncoder().encode(normalized);
      const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(digest))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      // fall through to the lightweight local hash
    }
  }
  return fallbackHash(normalized);
}

export function getAccount(): LocalAccount | null {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalAccount;
    if (!parsed?.email || !parsed?.passHash) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getSessionEmail(): string | null {
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function getSignedInAccount(): LocalAccount | null {
  const email = getSessionEmail();
  const account = getAccount();
  if (!email || !account) return null;
  return account.email.toLowerCase() === email.toLowerCase() ? account : null;
}

export async function createAccount(name: string, email: string, password: string): Promise<LocalAccount> {
  const passHash = await hashPassword(password);
  const account: LocalAccount = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passHash,
    createdAt: Date.now(),
  };
  window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  window.localStorage.setItem(SESSION_KEY, account.email);
  return account;
}

export async function signIn(email: string, password: string): Promise<LocalAccount | null> {
  const account = getAccount();
  if (!account || account.email !== email.trim().toLowerCase()) return null;
  const passHash = await hashPassword(password);
  if (passHash !== account.passHash) return null;
  window.localStorage.setItem(SESSION_KEY, account.email);
  return account;
}

export function signOut(): void {
  window.localStorage.removeItem(SESSION_KEY);
}

export function isEmailFormat(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
