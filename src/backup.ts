/**
 * Local backup + manual Google Drive sync for the pages database.
 *
 * Everything is plain JSON, so a backup is:
 *  - downloadable to the device (offline insurance),
 *  - pushable to / pullable from Google Drive with a manual access token.
 *
 * The Google Drive flow is deliberately manual (no OAuth client wiring):
 * the user pastes an access token from Google's OAuth Playground or their
 * own OAuth sign-in. We never store the token — it is used once per action.
 */

import type { Page } from "./database";

export interface BackupFile {
  app: "archeon";
  schema: 1;
  exportedAt: string;
  pages: Page[];
}

const DRIVE_FOLDER_NAME = "Archeon backups";
const DRIVE_FILE_PREFIX = "archeon-backup-";

function formatTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export async function buildBackup(pages: Page[]): Promise<BackupFile> {
  return {
    app: "archeon",
    schema: 1,
    exportedAt: new Date().toISOString(),
    pages,
  };
}

/** Download a backup file to the device. */
export async function downloadBackup(pages: Page[]): Promise<void> {
  const backup = await buildBackup(pages);
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `archeon-backup-${formatTimestamp()}.json`;
  anchor.click();
  // Give the browser a moment to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function parseBackup(text: string): BackupFile {
  const parsed = JSON.parse(text) as Partial<BackupFile>;
  if (parsed?.app !== "archeon" || !Array.isArray(parsed.pages)) {
    throw new Error("Not a valid Archeon backup file.");
  }
  if (parsed.schema !== 1) {
    throw new Error(`Unsupported backup version: ${parsed.schema}. This build restores version 1.`);
  }
  for (const page of parsed.pages) {
    if (typeof page?.id !== "string" || typeof page?.title !== "string") {
      throw new Error("Backup contains an invalid page record.");
    }
  }
  return parsed as BackupFile;
}

export async function readBackupFile(file: File): Promise<BackupFile> {
  return parseBackup(await file.text());
}

/** Find (or create) the "Archeon backups" folder in the user's Drive root. */
async function ensureDriveFolder(token: string): Promise<string> {
  const query = encodeURIComponent(
    `name='${DRIVE_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  );
  const search = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&pageSize=1`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!search.ok) throw new Error(`Drive search failed (${search.status}). Check your access token.`);
  const found = (await search.json()) as { files?: { id: string }[] };
  if (found.files?.length) return found.files[0].id;

  const create = await fetch("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: DRIVE_FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder",
    }),
  });
  if (!create.ok) throw new Error(`Could not create Drive folder (${create.status}).`);
  const folder = (await create.json()) as { id: string };
  return folder.id;
}

/** Upload the backup to Google Drive as a new dated file. */
export async function uploadBackupToDrive(pages: Page[], token: string): Promise<string> {
  const folderId = await ensureDriveFolder(token);
  const backup = await buildBackup(pages);
  const body =
    "--archeon-boundary\r\n" +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(backup) +
    "\r\n--archeon-boundary\r\n" +
    "Content-Type: application/json\r\n\r\n" +
    JSON.stringify({
      name: `${DRIVE_FILE_PREFIX}${formatTimestamp()}.json`,
      parents: [folderId],
    }) +
    "\r\n--archeon-boundary--";
  const response = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "multipart/related; boundary=archeon-boundary",
      },
      body,
    },
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Drive upload failed (${response.status}). ${detail.slice(0, 200)}`);
  }
  const created = (await response.json()) as { id: string; name: string };
  return created.name;
}

export interface DriveBackupSummary {
  id: string;
  name: string;
  modifiedTime?: string;
}

/** List Archeon backups stored in Drive (newest first). */
export async function listDriveBackups(token: string): Promise<DriveBackupSummary[]> {
  const query = encodeURIComponent(
    `name contains '${DRIVE_FILE_PREFIX}' and trashed=false`,
  );
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime)&pageSize=25`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!response.ok) throw new Error(`Drive listing failed (${response.status}). Check your access token.`);
  const data = (await response.json()) as { files?: DriveBackupSummary[] };
  return data.files ?? [];
}

/** Download and parse a backup file from Drive. */
export async function downloadDriveBackup(token: string, fileId: string): Promise<BackupFile> {
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!response.ok) throw new Error(`Could not download the backup (${response.status}).`);
  return parseBackup(await response.text());
}
