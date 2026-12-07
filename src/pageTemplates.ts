export interface PageTemplate {
  id: string;
  title: string;
  description: string;
  content: () => string;
}

export const pageTemplates: PageTemplate[] = [
  {
    id: "blank",
    title: "Untitled",
    description: "A clean page",
    content: () => "<p></p>",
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
    id: "journal",
    title: "Journal",
    description: "A dated reflection",
    content: () =>
      `<h1>${new Date().toLocaleDateString(undefined, { dateStyle: "long" })}</h1><h2>What is on my mind?</h2><p></p><h2>One thing I noticed</h2><p></p><h2>What I want to remember</h2><p></p>`,
  },
  {
    id: "tracker",
    title: "Simple tracker",
    description: "A small editable table",
    content: () =>
      "<h1>Simple tracker</h1><p>Add a row for each thing you want to keep an eye on.</p><table><tbody><tr><th><p>Item</p></th><th><p>Status</p></th><th><p>Notes</p></th></tr><tr><td><p></p></td><td><p></p></td><td><p></p></td></tr><tr><td><p></p></td><td><p></p></td><td><p></p></td></tr></tbody></table>",
  },
  {
    id: "dashboard",
    title: "Dashboard",
    description: "A flexible page overview",
    content: () =>
      "<h1>Dashboard</h1><p>A starting point for the things you are working on.</p><h2>Focus</h2><p></p><h2>Next up</h2><ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"false\"><label><input type=\"checkbox\"><span></span></label><div><p></p></div></li></ul><h2>Notes</h2><p></p>",
  },
];
