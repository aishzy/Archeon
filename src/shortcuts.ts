/**
 * Central keyboard-shortcut definitions for the workspace.
 *
 * Shortcuts use Cmd on Apple platforms and Ctrl elsewhere. Bindings avoid
 * browser and OS defaults (no Ctrl/Cmd+W/T/N/P/S/F/L/D/R) except Alt+←/→
 * and ⌘[ / ⌘], which intentionally take over browser history navigation
 * while the workspace is focused.
 */

const isApple =
  typeof navigator !== "undefined" &&
  (/Mac/.test(navigator.platform) || /Mac|iPhone|iPad/.test(navigator.userAgent));

export const mod = isApple ? "⌘" : "Ctrl+";
export const alt = isApple ? "⌥" : "Alt+";
export const shift = isApple ? "⇧" : "Shift+";
export const enter = isApple ? "↵" : "Enter";

export const SHORTCUTS = {
  findPage: `${mod}K`,
  commandPanel: `${mod}${shift}P`,
  newPage: `${mod}${alt}N`,
  toggleSidebar: `${mod}\\`,
  goHome: `${mod}1`,
  shortcutHelp: "?",
  back: `${alt}← · ${mod}[`,
  forward: `${alt}→ · ${mod}]`,
  focusSearch: "/",
  focusEditor: `${mod}${enter}`,
  text: `${mod}${shift}0`,
  heading1: `${mod}${shift}1`,
  heading2: `${mod}${shift}2`,
  heading3: `${mod}${shift}3`,
  numberedList: `${mod}${shift}7`,
  bulletList: `${mod}${shift}8`,
  checklist: `${mod}${shift}9`,
  codeBlock: `${mod}${alt}C`,
  slashMenu: "/",
  pageLink: "[[",
  moveBlock: `${mod}${shift}↑ / ${mod}${shift}↓`,
  duplicateBlock: `${mod}${shift}D`,
  deleteBlock: `${mod}${shift}⌫`,
  bold: `${mod}B`,
  italic: `${mod}I`,
  strike: `${mod}${shift}S`,
  inlineCode: `${mod}E`,
} as const;

export interface ShortcutInfo {
  label: string;
  keys: string;
}

export interface ShortcutGroup {
  title: string;
  shortcuts: ShortcutInfo[];
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: "Workspace",
    shortcuts: [
      { label: "Find a page", keys: SHORTCUTS.findPage },
      { label: "Command panel", keys: SHORTCUTS.commandPanel },
      { label: "New page", keys: SHORTCUTS.newPage },
      { label: "Show or hide sidebar", keys: SHORTCUTS.toggleSidebar },
      { label: "Go to home", keys: SHORTCUTS.goHome },
      { label: "Keyboard shortcuts", keys: SHORTCUTS.shortcutHelp },
    ],
  },
  {
    title: "Navigation",
    shortcuts: [
      { label: "Go back", keys: SHORTCUTS.back },
      { label: "Go forward", keys: SHORTCUTS.forward },
      { label: "Focus page search", keys: SHORTCUTS.focusSearch },
      { label: "Focus the editor", keys: SHORTCUTS.focusEditor },
    ],
  },
  {
    title: "Writing blocks",
    shortcuts: [
      { label: "Open the block menu", keys: SHORTCUTS.slashMenu },
      { label: "Link to a page", keys: SHORTCUTS.pageLink },
      { label: "Text", keys: SHORTCUTS.text },
      { label: "Heading 1 / 2 / 3", keys: `${SHORTCUTS.heading1} · ${SHORTCUTS.heading2} · ${SHORTCUTS.heading3}` },
      { label: "Bulleted list", keys: SHORTCUTS.bulletList },
      { label: "Numbered list", keys: SHORTCUTS.numberedList },
      { label: "Checklist", keys: SHORTCUTS.checklist },
      { label: "Code block", keys: SHORTCUTS.codeBlock },
    ],
  },
  {
    title: "Editing blocks",
    shortcuts: [
      { label: "Move block up or down", keys: SHORTCUTS.moveBlock },
      { label: "Duplicate block", keys: SHORTCUTS.duplicateBlock },
      { label: "Delete block", keys: SHORTCUTS.deleteBlock },
    ],
  },
  {
    title: "Formatting",
    shortcuts: [
      { label: "Bold", keys: SHORTCUTS.bold },
      { label: "Italic", keys: SHORTCUTS.italic },
      { label: "Strikethrough", keys: SHORTCUTS.strike },
      { label: "Inline code", keys: SHORTCUTS.inlineCode },
    ],
  },
];

/** Block ids that have a dedicated keyboard shortcut (see App's global handler). */
export const BLOCK_SHORTCUT_KEYS: Record<string, string> = {
  "0": "paragraph",
  "1": "heading1",
  "2": "heading2",
  "3": "heading3",
  "7": "ordered",
  "8": "bullet",
  "9": "checklist",
};
