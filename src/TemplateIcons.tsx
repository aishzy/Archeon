import { FileText, ListTodo, CalendarDays, NotebookPen, LayoutDashboard, KanbanSquare, StickyNote } from "lucide-react";

export interface TemplateMeta {
  id: string;
  title: string;
  description: string;
  icon: string;
  isCollection?: boolean;
}

export const templateMeta: TemplateMeta[] = [
  { id: "blank", title: "Blank page", description: "Start from an empty page", icon: "empty" },
  { id: "notes", title: "Notes", description: "Quick notes with sections", icon: "notes" },
  { id: "journal", title: "Journal", description: "A dated reflection", icon: "journal" },
  { id: "tasks", title: "Task list", description: "A simple checklist", icon: "tasks" },
  { id: "meeting", title: "Meeting notes", description: "Agenda, notes, and actions", icon: "meeting" },
  { id: "tracker", title: "Simple tracker", description: "A table collection with status", icon: "tracker", isCollection: true },
  { id: "dashboard", title: "Dashboard", description: "A flexible page overview", icon: "dashboard" },
];

export function TemplateIcon({ icon, size = 14 }: { icon: string; size?: number }) {
  const props = { size, "aria-hidden": true };
  switch (icon) {
    case "notes": return <StickyNote {...props} />;
    case "journal": return <NotebookPen {...props} />;
    case "tasks": return <ListTodo {...props} />;
    case "meeting": return <CalendarDays {...props} />;
    case "tracker": return <KanbanSquare {...props} />;
    case "dashboard": return <LayoutDashboard {...props} />;
    default: return <FileText {...props} />;
  }
}
