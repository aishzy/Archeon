import { useSyncExternalStore } from "react";
import { database } from "./database";
import type { SyncState, UserLogin } from "dexie-cloud-addon";

export type SyncStatus =
  | "disabled"
  | "signed-out"
  | "connecting"
  | "syncing"
  | "online"
  | "error";

interface SyncSnapshot {
  status: SyncStatus;
  signedIn: boolean;
  email: string | null;
  lastError: string | null;
}

let snapshot: SyncSnapshot = {
  status: "disabled",
  signedIn: false,
  email: null,
  lastError: null,
};
const listeners = new Set<() => void>();

function deriveStatus(state: SyncState | undefined, user: UserLogin | undefined): SyncStatus {
  if (!database.cloud?.options?.databaseUrl) return "disabled";
  if (state?.status === "error" || state?.phase === "error") return "error";
  if (!user?.isLoggedIn) return "signed-out";
  // phase reflects the data: "in-sync" means everything is mirrored, even
  // when the live websocket is paused (tab hidden / user idle → addon then
  // reports status "disconnected" while keeping phase "in-sync").
  if (state?.phase === "in-sync") return "online";
  if (state?.phase === "pushing" || state?.phase === "pulling" || state?.phase === "not-in-sync")
    return "syncing";
  if (state?.status === "connecting" || state?.phase === "initial") return "connecting";
  return user?.isLoggedIn ? "connecting" : "signed-out";
}

function emit(state: SyncState | undefined, user: UserLogin | undefined) {
  const next: SyncSnapshot = {
    status: deriveStatus(state, user),
    signedIn: Boolean(user?.isLoggedIn),
    email: user?.email ?? null,
    lastError: state?.error ? String(state.error.message || state.error) : null,
  };
  if (
    next.status !== snapshot.status ||
    next.signedIn !== snapshot.signedIn ||
    next.email !== snapshot.email ||
    next.lastError !== snapshot.lastError
  ) {
    snapshot = next;
    for (const listener of listeners) listener();
  }
}

let initialized = false;

/** Subscribe once to Dexie Cloud state (called from Root). Returns cleanup. */
export function initSyncObserver(): () => void {
  if (initialized) return () => {};
  initialized = true;
  // The addon is only applied to the main database; Subjects exist after the
  // addon runs, but stay inactive until configure() is called.
  const cloud = database.cloud;
  if (!cloud?.syncState || !cloud?.currentUser) return () => {};
  const emitCurrent = () => emit(cloud.syncState.value, cloud.currentUser.value);
  const stateSub = cloud.syncState.subscribe(() => emitCurrent());
  const userSub = cloud.currentUser.subscribe(() => emitCurrent());
  // Subjects are BehaviorSubjects: subscribing emits the current value, but
  // emit() runs before both subscriptions exist, so read the final state once.
  emitCurrent();
  return () => {
    stateSub.unsubscribe();
    userSub.unsubscribe();
    initialized = false;
  };
}

export function subscribeSyncStatus(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function getSyncSnapshot(): SyncSnapshot {
  return snapshot;
}

export function useSyncStatus(): SyncSnapshot {
  return useSyncExternalStore(subscribeSyncStatus, getSyncSnapshot);
}
