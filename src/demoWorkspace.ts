import { demoDatabase, starterPages, subjectPages, type Page } from "./database";

/**
 * Demo-session dataset and database. The demo runs on a throwaway IndexedDB
 * database ("archeon-demo") seeded with the sample pages, so everything the
 * user tries in the demo works for real — but is discarded when the demo
 * ends. The user's actual workspace database is never touched.
 */
export const demoDataset: Page[] = [...starterPages, ...subjectPages];

/** Wipe the demo database and seed it with the sample pages. */
export async function resetDemoDatabase(): Promise<void> {
  await demoDatabase.transaction("rw", demoDatabase.pages, async () => {
    await demoDatabase.pages.clear();
    await demoDatabase.pages.bulkAdd([...starterPages, ...subjectPages]);
  });
}

/** Remove the demo database contents entirely (demo mode left). */
export async function clearDemoDatabase(): Promise<void> {
  await demoDatabase.pages.clear();
}

export { demoDatabase };
