import Dexie, { type EntityTable } from "dexie";
import type { Collection } from "./collectionTypes";
import type { PageWidth, Typography } from "./workspacePreferences";

export interface Page {
  id: string;
  title: string;
  content: string;
  links: string[];
  /** Optional structured collection (table + board views). */
  collection?: Collection;
  folder?: string;
  tags?: string[];
  parentId?: string;
  icon?: string;
  /** Optional cover treatment id from PAGE_COVERS. */
  cover?: string;
  /** Per-page layout overrides; falls back to workspace preferences. */
  layout?: { width?: PageWidth; typography?: Typography };
  favorite?: boolean;
  archivedAt?: number;
  position?: { x: number; y: number };
  mobilePosition?: { x: number; y: number };
  graphPosition?: { x: number; y: number };
  order: number;
  createdAt: number;
  updatedAt: number;
}

class ArcheonDatabase extends Dexie {
  pages!: EntityTable<Page, "id">;

  constructor() {
    super("archeon");
    this.version(1).stores({
      pages: "id, order, updatedAt",
    });
  }
}

export const database = new ArcheonDatabase();

export function getPlainText(html: string) {
  return new DOMParser().parseFromString(html, "text/html").body.textContent?.toLowerCase() ?? "";
}

export const starterPages: Page[] = [
  {
    id: "home",
    title: "Home",
    order: 0,
    createdAt: 1,
    updatedAt: 4,
    links: ["atlas", "field-notes"],
    content: `<p>A little space for the things you want to remember. Start with a thought, then follow it wherever it leads.</p><h2>Today</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Write down one thing worth remembering</p></div></li><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Take a short walk without your phone</p></div></li><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Make a little room to think</p></div></li></ul><p>Curious about how ideas connect? Visit <a href="page://atlas">Project Atlas</a> or explore your <a href="page://field-notes">field notes</a>.</p>`,
  },
  {
    id: "atlas",
    title: "Project Atlas",
    order: 1,
    createdAt: 2,
    updatedAt: 3,
    links: ["field-notes", "reading-list"],
    content: `<p><strong>A small project, with plenty of room to wander.</strong></p><p>Collect early thoughts here. The interesting part is often the space between ideas, so connect this page to your <a href="page://field-notes">field notes</a> and <a href="page://reading-list">reading list</a>.</p><h2>Next steps</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Sketch the simplest possible version</p></div></li><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Gather a few useful references</p></div></li></ul>`,
  },
  {
    id: "field-notes",
    title: "Field Notes",
    order: 2,
    createdAt: 3,
    updatedAt: 2,
    links: ["home"],
    content: `<p>Quick observations, half-formed ideas, and details worth coming back to.</p><h2>On noticing</h2><p>A good note does not need to be finished. Give an idea a name, link it to somewhere it might belong, and let it grow later.</p><p>Related: <a href="page://home">Home</a>.</p>`,
  },
  {
    id: "reading-list",
    title: "Reading List",
    order: 3,
    createdAt: 4,
    updatedAt: 1,
    links: ["atlas"],
    content: `<p>Things to read, revisit, or pass along.</p><h2>Up next</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Add something that made you curious</p></div></li></ul><p>A reading list can be a map, too. See <a href="page://atlas">Project Atlas</a>.</p>`,
  },
];
