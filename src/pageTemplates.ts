import type { Collection, CollectionPropertyType, CollectionRow } from "./collectionTypes";

export interface PageTemplate {
  id: string;
  title: string;
  description: string;
  content: () => string;
  collection?: () => Collection;
}

export const pageTemplates: PageTemplate[] = [
  {
    id: "blank",
    title: "Blank page",
    description: "A clean page",
    content: () => "<p></p>",
  },
  {
    id: "notes",
    title: "Notes",
    description: "Quick notes with sections",
    content: () =>
      "<h1>Notes</h1><p>Capture ideas as they come — keep it short and revise later.</p><h2>Thoughts</h2><ul><li><p></p></li></ul><h2>Details worth remembering</h2><p></p>",
  },
  {
    id: "journal",
    title: "Journal",
    description: "A dated reflection",
    content: () =>
      `<h1>${new Date().toLocaleDateString(undefined, { dateStyle: "long" })}</h1><h2>What is on my mind?</h2><p></p><h2>One thing I noticed</h2><p></p><h2>What I want to remember</h2><p></p>`,
  },
  {
    id: "tasks",
    title: "Task list",
    description: "A simple checklist",
    content: () =>
      '<h1>Task list</h1><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>First task</p></div></li><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Another task</p></div></li></ul>',
  },
  {
    id: "meeting",
    title: "Meeting notes",
    description: "Agenda, notes, and actions",
    content: () =>
      "<h1>Meeting notes</h1><p><strong>Date:</strong> </p><h2>Attendees</h2><ul><li><p></p></li></ul><h2>Agenda</h2><ol><li><p></p></li></ol><h2>Notes</h2><p></p><h2>Next actions</h2><ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"false\"><label><input type=\"checkbox\"><span></span></label><div><p></p></div></li></ul>",
  },
  {
    id: "tracker",
    title: "Simple tracker",
    description: "A table collection with status",
    content: () => "<h1>Simple tracker</h1><p>Add a row for each thing you want to keep an eye on. Use the table or board view, sort, and filter below.</p>",
    collection: () => ({
      properties: [
        { id: "title", name: "Name", type: "title" },
        { id: "status", name: "Status", type: "select", options: ["Not started", "In progress", "Done"] },
        { id: "notes", name: "Notes", type: "text" },
      ],
      rows: [
        { id: crypto.randomUUID(), values: { title: "First item", status: "Not started", notes: "Double-click any cell to edit." } },
        { id: crypto.randomUUID(), values: { title: "Another item", status: "In progress", notes: "Switch to the board view above." } },
      ],
      view: "table",
      sort: null,
      filter: null,
    }),
  },
  {
    id: "dashboard",
    title: "Dashboard",
    description: "A flexible page overview",
    content: () =>
      "<h1>Dashboard</h1><p>A starting point for the things you are working on.</p><h2>Focus</h2><p></p><h2>Next up</h2><ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"false\"><label><input type=\"checkbox\"><span></span></label><div><p></p></div></li></ul><h2>Notes</h2><p></p>",
  },
];

// Re-export types used by callers.
export type { Collection, CollectionPropertyType, CollectionRow };
