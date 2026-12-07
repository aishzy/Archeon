/**
 * Session onboarding state. Tracks how the workspace was initialized so the
 * app can tell a demo (temporary, seeded, easily discarded) apart from a real
 * session that started fresh or with sample pages.
 */

import { database, starterPages, subjectPages } from "./database";

export type WorkspaceMode = "demo" | "fresh" | "sample";

export interface WorkspaceState {
  mode: WorkspaceMode;
  startedAt: number;
}

const WORKSPACE_KEY = "archeon.workspace";

export function loadWorkspaceState(): WorkspaceState | null {
  try {
    const stored = window.localStorage.getItem(WORKSPACE_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as Partial<WorkspaceState>;
    if (parsed.mode !== "demo" && parsed.mode !== "fresh" && parsed.mode !== "sample") return null;
    return {
      mode: parsed.mode,
      startedAt: typeof parsed.startedAt === "number" ? parsed.startedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveWorkspaceState(state: WorkspaceState) {
  try {
    window.localStorage.setItem(WORKSPACE_KEY, JSON.stringify(state));
  } catch {
    // Storage may be unavailable; the mode simply won't persist.
  }
}

export function clearWorkspaceState() {
  try {
    window.localStorage.removeItem(WORKSPACE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Initialize the real workspace database for a chosen onboarding mode.
 * Both modes first reset the database so the choice is deterministic — a
 * leftover workspace from an earlier session never leaks into a new one:
 * "fresh" ends up truly empty, "sample" ends up with exactly the guided and
 * example pages.
 */
export async function setupWorkspaceDatabase(mode: Exclude<WorkspaceMode, "demo">): Promise<void> {
  await database.pages.clear();
  if (mode === "sample") {
    await database.pages.bulkAdd([...starterPages, ...subjectPages]);
  }
}
