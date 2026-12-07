/**
 * Session onboarding state. Tracks how the workspace was initialized so the
 * app can tell a demo (temporary, seeded, easily discarded) apart from a real
 * session that started fresh or with sample pages.
 */

import { database, starterPages, subjectPages, type Page } from "./database";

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
 * Initialize the real workspace database for a chosen onboarding mode:
 * "sample" adds the guided and example pages (idempotent — a workspace that
 * already has content is left alone), "fresh" seeds a single empty Home page
 * when the database is still empty.
 */
export async function setupWorkspaceDatabase(mode: Exclude<WorkspaceMode, "demo">): Promise<void> {
  if (mode === "sample") {
    await database.transaction("rw", database.pages, async () => {
      const existing = await database.pages.toArray();
      if (existing.length > 0) return;
      await database.pages.bulkAdd([...starterPages, ...subjectPages]);
    });
  } else {
    await database.transaction("rw", database.pages, async () => {
      const existing = await database.pages.toArray();
      if (existing.length === 0) {
        await database.pages.add({
          ...starterPages[0],
          content: "<p></p>",
          links: [],
        } satisfies Page);
      }
    });
  }
}
