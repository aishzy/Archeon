import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Archive,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Command,
  Copy,
  FilePlus2,
  FileText,
  GitFork,
  Home,
  Highlighter,
  Image as ImageIcon,
  Link2,
  List,
  ListOrdered,
  ListTree,
  LoaderCircle,
  Underline as UnderlineIcon,
  LogOut,
  FileDown,
  FileUp,
  Menu,
  Minus,
  Monitor,
  MoreHorizontal,
  Moon,
  PanelLeftClose,
  Plus,
  Quote,
  Search,
  Sparkles,
  Settings,
  Star,
  Sun,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { EditorView } from "prosemirror-view";
import Link from "@tiptap/extension-link";
import StarterKit from "@tiptap/starter-kit";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import Highlight from "@tiptap/extension-highlight";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import Image from "@tiptap/extension-image";
import { Details, DetailsContent } from "@tiptap/extension-details";
import { ToggleHeadingSummary, ImageBlockExt, setToggleHeading, BlockInputRules } from "./ToggleImageBlocks";
import { TableOfContents } from "./TableOfContents";
import { TableControls } from "./TableControls";
import { database, getPlainText, type Page } from "./database";
import KnowledgeGraph from "./KnowledgeGraph";
import { PageDate } from "./PageDate";
import { Callout } from "./Callout";
import { BlockHandle, BLOCK_MENU_EVENT, type BlockMenuDetail } from "./BlockHandle";
import { pageTemplates } from "./pageTemplates";
import { templateMeta, TemplateIcon } from "./TemplateIcons";
import CollectionView from "./CollectionView";
import { cloneCollection, type Collection } from "./collectionTypes";
import { SlashMenu, filterSlashItems } from "./SlashMenu";
import { deleteCurrentBlock, duplicateCurrentBlock, moveCurrentBlock } from "./blockCommands";
import { PageDot } from "./PageDot";
import { QuickSwitcher } from "./QuickSwitcher";
import { PageRowMenu } from "./PageRowMenu";
import { IconPicker } from "./IconPicker";
import { CoverPicker } from "./CoverPicker";
import { PAGE_COVERS } from "./pageCovers";
import { SidebarSettingsPopover } from "./SidebarSettingsPopover";
import { PageLinkPicker, filterLinkPages, type LinkPickerPage } from "./PageLinkPicker";
import { BrokenLink, brokenLinkKey } from "./BrokenLink";
import { parseMarkdown, type MarkdownParseResult } from "./markdownToHtml";
import { buildFrontmatter, htmlToMarkdown, safePageFilename } from "./htmlToMarkdown";
import { CommandPanel, type CommandItem } from "./CommandPanel";
import { ShortcutHelpDialog } from "./ShortcutHelpDialog";
import { OnboardingDialog, type OnboardingChoice } from "./OnboardingDialog";
import { SettingsDialog } from "./SettingsDialog";
import { clearDemoDatabase, demoDatabase, resetDemoDatabase } from "./demoWorkspace";
import { setupWorkspaceDatabase, type WorkspaceMode } from "./workspace";
import { loadProfile, saveProfile, PROFILE_ACCENT_COLORS, type Profile } from "./profile";
import { SHORTCUTS, BLOCK_SHORTCUT_KEYS } from "./shortcuts";
import {
  loadPreferences,
  savePreferences,
  type SidebarSection,
  type WorkspacePreferences,
  type PageWidth,
  type Typography,
  PAGE_WIDTH_LABELS,
  TYPOGRAPHY_LABELS,
} from "./workspacePreferences";
import type { ThemeMode } from "./themeMode";

type Theme = "light" | "dark";

function extractPageLinks(html: string): string[] {
  const document = new DOMParser().parseFromString(html, "text/html");
  return [
    ...new Set(
      Array.from(document.querySelectorAll('a[href^="page://"]'))
        .map((anchor) => anchor.getAttribute("href")?.slice("page://".length))
        .filter((id): id is string => Boolean(id)),
    ),
  ];
}

function greetingForTime(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function relativeTime(timestamp: number) {
  const minutes = Math.round((Date.now() - timestamp) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function localDateValue(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function countOpenTasks(html: string) {
  const document = new DOMParser().parseFromString(html, "text/html");
  return document.querySelectorAll('ul[data-type="taskList"] li[data-checked="false"]').length;
}

function getDescendantIds(parentId: string, pages: Page[]) {
  const descendants = new Set<string>();
  const pending = [parentId];
  while (pending.length) {
    const currentId = pending.pop();
    if (!currentId) continue;
    for (const page of pages) {
      if (page.parentId === currentId && !descendants.has(page.id)) {
        descendants.add(page.id);
        pending.push(page.id);
      }
    }
  }
  return descendants;
}

interface AppProps {
  theme: Theme;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  userName: string | null;
  /** "demo" while the user is exploring; "fresh" | "sample" for a real workspace. */
  workspaceMode: WorkspaceMode | null;
  onWorkspaceModeChange: (mode: WorkspaceMode | null) => void;
  /** Leave demo mode back to the landing page. */
  onExitDemo: () => void;
  onSignOut: () => void;
}

function App({
  theme,
  themeMode,
  onChangeThemeMode,
  userName,
  workspaceMode,
  onWorkspaceModeChange,
  onExitDemo,
  onSignOut,
}: AppProps) {
  const [pages, setPages] = useState<Page[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [exitDemoPrompt, setExitDemoPrompt] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = Number(localStorage.getItem("archeon.sidebarWidth"));
    return saved >= 210 && saved <= 420 ? saved : 252;
  });
  const [sidebarResizing, setSidebarResizing] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [graphOpen, setGraphOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [linkMenuOpen, setLinkMenuOpen] = useState(false);
  const [pageMenuOpen, setPageMenuOpen] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [slashMenuOpen, setSlashMenuOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");
  const [slashIndex, setSlashIndex] = useState(0);
  const [linkPicker, setLinkPicker] = useState<{ query: string; index: number; from: number } | null>(null);
  const [blockMenu, setBlockMenu] = useState<{ index: number; left: number; top: number } | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);
  const [commandPanelOpen, setCommandPanelOpen] = useState(false);
  const [shortcutHelpOpen, setShortcutHelpOpen] = useState(false);
  const [rowMenuPageId, setRowMenuPageId] = useState<string | null>(null);
  const [rowMenuAnchor, setRowMenuAnchor] = useState<HTMLElement | null>(null);
  const [markdownImport, setMarkdownImport] = useState<{ busy: boolean; message: string | null }>({ busy: false, message: null });
  const [importFileInputOpen, setImportFileInputOpen] = useState(false);
  const markdownImportTimer = useRef<number | null>(null);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => {
    try {
      const stored = window.localStorage.getItem("archeon-collapsed-pages");
      return new Set<string>(stored ? (JSON.parse(stored) as string[]) : []);
    } catch {
      return new Set<string>();
    }
  });
  const [preferences, setPreferences] = useState<WorkspacePreferences>(() => loadPreferences());
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [sidebarMenuOpen, setSidebarMenuOpen] = useState(false);
  const [title, setTitle] = useState("");
  /** True while the throwaway "Explore Archeon" demo session is running. */
  const demoActive = workspaceMode === "demo";
  /** Pages live in the real database, except in demo mode where they run in
   *  the throwaway demo database — every write below goes to this alias. */
  const db = demoActive ? demoDatabase : database;
  const activeIdRef = useRef<string | null>(null);
  const pendingRef = useRef<{ id: string; html: string } | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slashMenuOpenRef = useRef(false);
  slashMenuOpenRef.current = slashMenuOpen;
  const linkPickerRef = useRef<{ query: string; index: number; from: number } | null>(null);
  linkPickerRef.current = linkPicker;
  activeIdRef.current = activeId;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "dark" ? "#070b12" : "#f7f9fc",
    );
  }, [theme]);

  const persistPending = useCallback(async () => {
    const pending = pendingRef.current;
    if (!pending) return true;
    pendingRef.current = null;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    const links = extractPageLinks(pending.html);
    const updatedAt = Date.now();
    try {
      await db.pages.update(pending.id, {
        content: pending.html,
        links,
        updatedAt,
      });
      setPages((current) =>
        current.map((page) =>
          page.id === pending.id ? { ...page, content: pending.html, links, updatedAt } : page,
        ),
      );
      setError(null);
      setSaving(false);
      return true;
    } catch (reason) {
      pendingRef.current = pending;
      setSaving(false);
      setError(reason instanceof Error ? `Couldn't save this page: ${reason.message}` : "Couldn't save this page.");
      return false;
    }
  }, []);

  const handleSlashKeydown = (event: KeyboardEvent): boolean | null => {
    const items = filterSlashItems(slashQuery);
    const pick = (direction: 1 | -1) => {
      if (!items.length) return;
      setSlashIndex((current) => (current + direction + items.length) % items.length);
    };
    if (event.key === "ArrowDown") {
      pick(1);
      return true;
    }
    if (event.key === "ArrowUp") {
      pick(-1);
      return true;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      const item = items[Math.min(slashIndex, items.length - 1)];
      if (item) {
        insertBlock(item.id);
      } else {
        setSlashMenuOpen(false);
      }
      return true;
    }
    if (event.key === "Escape") {
      setSlashMenuOpen(false);
      return true;
    }
    if (event.key === "Backspace") {
      if (!slashQuery) {
        setSlashMenuOpen(false);
        return null;
      }
      setSlashQuery(slashQuery.slice(0, -1));
      setSlashIndex(0);
      return true;
    }
    if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      setSlashQuery(slashQuery + event.key);
      setSlashIndex(0);
      return true;
    }
    return null;
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: false,
      }),
      Highlight.configure({ multicolor: true }),
      TextStyle,
      Color,
      Image.configure({ allowBase64: true }),
      Details,
      DetailsContent,
      ToggleHeadingSummary,
      ImageBlockExt,
      BlockInputRules,
      TableOfContents,
      TaskList,
      TaskItem.configure({ nested: false }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      PageDate,
      Link.configure({
        openOnClick: false,
        autolink: false,
        // `page` = internal links; `wiki` = unresolved links imported from
        // Markdown [[wikilinks]], preserved as visibly broken until resolved.
        protocols: [{ scheme: "page", optionalSlashes: true }, { scheme: "wiki", optionalSlashes: true }],
      }),
      Callout,
      BlockHandle,
      BrokenLink,
    ],
    content: "",
    editorProps: {
      attributes: {
        "aria-label": "Page content",
        class: "tiptap-content",
      },
      handleKeyDown: (view, event) => {
        if (slashMenuOpenRef.current) {
          const handled = handleSlashKeydown(event);
          if (handled !== null) return handled;
        }
        if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key === "ArrowUp") {
          return moveCurrentBlock(view, -1);
        }
        if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key === "ArrowDown") {
          return moveCurrentBlock(view, 1);
        }
        if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key === "Backspace") {
          return deleteCurrentBlock(view);
        }
        if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "d") {
          return duplicateCurrentBlock(view);
        }
        // Mod+Shift+0–3 headings, 7/8/9 lists — Tiptap ships 7/8/9 natively; add the rest.
        if ((event.metaKey || event.ctrlKey) && event.shiftKey && BLOCK_SHORTCUT_KEYS[event.key] !== undefined) {
          const block = BLOCK_SHORTCUT_KEYS[event.key];
          if (block !== "ordered" && block !== "bullet" && block !== "checklist") {
            event.preventDefault();
            insertBlockRef.current?.(block);
            return true;
          }
        }
        if (event.key === "[" && !event.metaKey && !event.ctrlKey && !event.altKey) {
          const { $from } = view.state.selection;
          if (view.state.selection.empty && $from.parent.isTextblock) {
            const before = $from.parent.textBetween(Math.max(0, $from.parentOffset - 1), $from.parentOffset);
            if (before === "[") {
              // The second "[" lands in the document; the picker then intercepts
              // further keys so the query stays out of the page content.
              // $from.pos is the cursor before the second "[" is inserted, hence +1.
              setLinkPicker({ query: "", index: 0, from: $from.pos + 1 });
            }
          }
          return false;
        }
        if (event.key === "Escape" && linkPickerRef.current) {
          removeLinkBrackets(view);
          setLinkPicker(null);
          return true;
        }
        if (linkPickerRef.current) {
          const handled = handleLinkPickerKeydown(event, view);
          if (handled !== null) return handled;
        }
        if (event.key === "/" && !event.shiftKey && view.state.selection.empty) {
          const { $from } = view.state.selection;
          if ($from.parent.isTextblock && $from.parent.textContent.length === 0) {
            setSlashMenuOpen(true);
            setSlashQuery("");
            setSlashIndex(0);
            return true;
          }
        }
        if (event.key === "Escape" && slashMenuOpen) {
          setSlashMenuOpen(false);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const id = activeIdRef.current;
      if (!id) return;
      pendingRef.current = { id, html: currentEditor.getHTML() };
      setSaving(true);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void persistPending();
      }, 450);
    },
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        if (workspaceMode === "demo") {
          // Demo session: run on a throwaway database so everything works for
          // real, but nothing the user tries ever touches their workspace.
          await resetDemoDatabase();
          const demoPages = await demoDatabase.pages.orderBy("order").toArray();
          if (!cancelled) {
            setPages(demoPages);
            setActiveId(demoPages.find((page) => !page.archivedAt)?.id ?? null);
            setError(null);
          }
        } else {
          // Real workspace: never seed here — dummy pages are only added when
          // the user opts in during onboarding. Existing workspaces open
          // exactly as they were left.
          const storedPages = await db.pages.orderBy("order").toArray();
          if (!cancelled) {
            setPages(storedPages);
            // Fresh workspaces land on Home (no active page).
            setActiveId(storedPages.length > 0 ? storedPages.find((page) => !page.archivedAt)?.id ?? null : null);
            setError(null);
          }
        }
      } catch (reason) {
        if (!cancelled) {
          setError(
            reason instanceof Error
              ? `Your local workspace couldn't be opened: ${reason.message}`
              : "Your local workspace couldn't be opened.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [workspaceMode]);

  const initializeWorkspace = useCallback(async (choice: OnboardingChoice) => {
    // Always targets the real workspace database, even when called from the
    // demo — this is the moment the user leaves the demo behind.
    if (demoActive) await clearDemoDatabase();
    try {
      await setupWorkspaceDatabase(choice);
    } catch {
      // Best-effort reset; the workspace still opens.
    }
    onWorkspaceModeChange(choice);
    const storedPages = await database.pages.orderBy("order").toArray();
    setPages(storedPages);
    // Fresh = no pages yet, so this lands on Home (null); sample opens its first page.
    setActiveId(storedPages.find((page) => !page.archivedAt)?.id ?? null);
  }, [onWorkspaceModeChange, demoActive]);

  /** Leave the demo and set up a real workspace (fresh or with samples). */
  const exitDemoToWorkspace = useCallback(async (choice: OnboardingChoice) => {
    await initializeWorkspace(choice);
  }, [initializeWorkspace]);

  const activePage = pages.find((page) => page.id === activeId) ?? null;

  useEffect(() => {
    if (!activePage || !editor) return;
    setTitle(activePage.title);
    if (editor.getHTML() !== activePage.content) {
      editor.commands.setContent(activePage.content, { emitUpdate: false });
    }
    setPageMenuOpen(false);
    setLinkMenuOpen(false);
    setLinkPicker(null);
    setSlashMenuOpen(false);
    setSlashQuery("");
    setBlockMenu(null);
  }, [activePage?.id, editor]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const close = () => setUserMenuOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [userMenuOpen]);

  useEffect(() => {
    const openBlockMenu = (event: Event) => {
      const detail = (event as CustomEvent<BlockMenuDetail>).detail;
      const surface = document.querySelector(".editor-surface");
      const bounds = surface?.getBoundingClientRect();
      if (!bounds) return;
      setBlockMenu({ index: detail.index, left: detail.rect.left - bounds.left, top: detail.rect.bottom - bounds.top + 4 });
    };
    window.addEventListener(BLOCK_MENU_EVENT, openBlockMenu);
    return () => window.removeEventListener(BLOCK_MENU_EVENT, openBlockMenu);
  }, []);

  useEffect(() => {
    if (!blockMenu) return;
    const close = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-block-menu], .block-handle")) return;
      setBlockMenu(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [blockMenu]);

  // Keep the editor's broken-link highlighting in sync with the page list.
  useEffect(() => {
    if (!editor) return;
    const ids = new Set(pages.map((page) => page.id));
    editor.view.dispatch(editor.state.tr.setMeta(brokenLinkKey, ids));
  }, [pages, editor]);

  // Close the page-link popover when clicking elsewhere.
  useEffect(() => {
    if (!linkMenuOpen) return;
    const close = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest(".toolbar-link-wrap")) return;
      setLinkMenuOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [linkMenuOpen]);

  const navigateHomeRef = useRef<() => void>(() => {});
  const openPageRef = useRef<((id: string) => void) | null>(null);
  const createPageRef = useRef<(templateId?: string, parentId?: string) => void>(() => {});
  const insertBlockRef = useRef<((block: string) => void) | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const pageHistoryRef = useRef<{ ids: string[]; index: number }>({ ids: [], index: -1 });
  const [historyPosition, setHistoryPosition] = useState({ back: 0, forward: 0 });
  const sidebarOpenRef = useRef(sidebarOpen);
  sidebarOpenRef.current = sidebarOpen;

  const isTypingTarget = (event: KeyboardEvent) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return false;
    return (
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable
    );
  };

  const goBack = useCallback(() => {
    const history = pageHistoryRef.current;
    if (history.index <= 0) return;
    history.index -= 1;
    setHistoryPosition({ back: history.index, forward: history.ids.length - 1 - history.index });
    const id = history.ids[history.index];
    if (id === "graph") setGraphOpen(true);
    else if (id === "home") navigateHomeRef.current();
    else if (id) openPageRef.current?.(id);
  }, []);

  const goForward = useCallback(() => {
    const history = pageHistoryRef.current;
    if (history.index >= history.ids.length - 1) return;
    history.index += 1;
    setHistoryPosition({ back: history.index, forward: history.ids.length - 1 - history.index });
    const id = history.ids[history.index];
    if (id === "graph") setGraphOpen(true);
    else if (id === "home") navigateHomeRef.current();
    else if (id) openPageRef.current?.(id);
  }, []);

  const toggleSidebar = useCallback(() => {
    // On phone widths the sidebar overlays the page; open it instead of hiding the desktop rail.
    if (window.matchMedia("(max-width: 760px)").matches) setMobileSidebarOpen((open) => !open);
    else setSidebarOpen((open) => !open);
  }, []);

  const onSidebarResizeStart = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia("(max-width: 760px)").matches) return;
    event.preventDefault();
    setSidebarResizing(true);
    const startX = event.clientX;
    const startWidth = sidebarWidth;
    const onMove = (moveEvent: PointerEvent) => {
      const next = Math.min(420, Math.max(210, startWidth + moveEvent.clientX - startX));
      setSidebarWidth(next);
    };
    const onUp = () => {
      setSidebarResizing(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      try {
        localStorage.setItem("archeon.sidebarWidth", String(Math.round(startWidth)));
      } catch {
        // localStorage unavailable; width just won't persist
      }
      // Persist the final width from the latest state
      setSidebarWidth((finalWidth) => {
        try {
          localStorage.setItem("archeon.sidebarWidth", String(Math.round(finalWidth)));
        } catch {
          // ignore
        }
        return finalWidth;
      });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }, [sidebarWidth]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const modKey = event.metaKey || event.ctrlKey;
      const key = event.key;
      const typing = isTypingTarget(event);

      if (modKey && !event.altKey && !event.shiftKey && key.toLowerCase() === "k") {
        event.preventDefault();
        setQuickSwitcherOpen(true);
        return;
      }
      if (modKey && event.shiftKey && !event.altKey && key.toLowerCase() === "p") {
        event.preventDefault();
        setCommandPanelOpen(true);
        return;
      }
      if (modKey && event.altKey && !event.shiftKey && key.toLowerCase() === "n") {
        event.preventDefault();
        createPageRef.current();
        return;
      }
      if (modKey && !event.shiftKey && !event.altKey && key === "\\") {
        event.preventDefault();
        toggleSidebar();
        return;
      }
      if (modKey && !event.shiftKey && !event.altKey && key === "1") {
        event.preventDefault();
        navigateHomeRef.current();
        return;
      }
      if (modKey && !event.shiftKey && !event.altKey && key === "Enter") {
        event.preventDefault();
        editor?.chain().focus("start").run();
        return;
      }
      if (modKey && event.altKey && !event.shiftKey && key.toLowerCase() === "c" && !typing) {
        // Browser-unclaimed outside inputs; in the editor it falls through to Tiptap's code-block shortcut.
        event.preventDefault();
        editor?.chain().focus().toggleCodeBlock().run();
        return;
      }
      if (
        ((event.altKey && !modKey && (key === "ArrowLeft" || key === "ArrowRight")) ||
          (modKey && !event.altKey && (key === "[" || key === "]"))) &&
        !typing
      ) {
        const back = key === "ArrowLeft" || key === "[";
        if (pageHistoryRef.current.index > 0 || (!back && pageHistoryRef.current.index < pageHistoryRef.current.ids.length - 1)) {
          event.preventDefault();
          if (back) goBack();
          else goForward();
        }
        return;
      }
      if (event.key === "/" && !modKey && !event.altKey && !typing) {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (event.key === "?" && !modKey && !event.altKey && !typing) {
        event.preventDefault();
        setShortcutHelpOpen(true);
        return;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editor, goBack, goForward, toggleSidebar]);

  // Sync the history pointer after every navigation. Home (no active page) is
  // tracked as the "home" entry so back/forward can return to it.
  useEffect(() => {
    const history = pageHistoryRef.current;
    const entry = graphOpen ? "graph" : activeId ?? "home";
    const current = history.ids[history.index];
    if (entry === current) return;
    history.ids = [...history.ids.slice(0, history.index + 1), entry];
    history.index += 1;
    setHistoryPosition({ back: history.index, forward: history.ids.length - 1 - history.index });
  }, [activeId, graphOpen]);

  useEffect(
    () => () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    },
    [],
  );

  const openPage = useCallback(
    (id: string) => {
      if (id === activeIdRef.current) {
        setGraphOpen(false);
        setMobileSidebarOpen(false);
        return;
      }
      void persistPending().then((saved) => {
        if (!saved) return;
        setActiveId(id);
        setShowArchived(Boolean(pages.find((page) => page.id === id)?.archivedAt));
        setGraphOpen(false);
        setMobileSidebarOpen(false);
      });
    },
    [pages, persistPending],
  );
  openPageRef.current = openPage;

  const toggleCollapsed = useCallback((pageId: string) => {
    setCollapsedIds((current) => {
      const next = new Set(current);
      if (next.has(pageId)) next.delete(pageId);
      else next.add(pageId);
      try {
        window.localStorage.setItem("archeon-collapsed-pages", JSON.stringify([...next]));
      } catch {
        /* localStorage unavailable — collapse state stays in memory */
      }
      return next;
    });
  }, []);

  const setIcon = async (page: Page, icon: string | undefined) => {
    try {
      await db.pages.update(page.id, { icon });
      setPages((current) => current.map((item) => (item.id === page.id ? { ...item, icon } : item)));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't save the page icon: ${reason.message}` : "Couldn't save the page icon.");
    }
  };

  const setCover = async (page: Page, cover: string | undefined) => {
    try {
      await db.pages.update(page.id, { cover });
      setPages((current) => current.map((item) => (item.id === page.id ? { ...item, cover } : item)));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't save the page cover: ${reason.message}` : "Couldn't save the page cover.");
    }
  };

  const setLayoutOverride = async (page: Page, layout: Page["layout"]) => {
    try {
      await db.pages.update(page.id, { layout });
      setPages((current) => current.map((item) => (item.id === page.id ? { ...item, layout } : item)));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't save the page layout: ${reason.message}` : "Couldn't save the page layout.");
    }
  };

  const createPage = async (templateId = "blank", parentId?: string) => {
    const template = pageTemplates.find((item) => item.id === templateId) ?? pageTemplates[0];
    let content = template.content();    // A new sub-page links back to its parent so the relationship is visible
    // in backlinks and the graph view from the moment it is created.
    if (parentId) {
      const parent = pages.find((item) => item.id === parentId);
      if (parent) {
        const parentTitle = (parent.title || "Untitled")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
        content = `<p class="parent-link-line">Part of <a href="page://${parent.id}">${parentTitle}</a></p>${content}`;
      }
    }
    const now = Date.now();
    const page: Page = {
      id: crypto.randomUUID(),
      title: template.title,
      content,
      links: extractPageLinks(content),
      parentId,
      order: pages.length ? Math.max(...pages.map((item) => item.order)) + 1 : 0,
      createdAt: now,
      updatedAt: now,
      collection: template.collection?.(),
    };
    try {
      if (!await persistPending()) return;
      await db.pages.add(page);
      setPages((current) => [...current, page].sort((a, b) => a.order - b.order));
      setActiveId(page.id);
      setGraphOpen(false);
      setMobileSidebarOpen(false);
      setShowArchived(false);
      setTemplateMenuOpen(false);
      if (parentId) setCollapsedIds((current) => {
        const next = new Set(current);
        next.delete(parentId);
        return next;
      });
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't create a page: ${reason.message}` : "Couldn't create a page.");
    }
  };
  createPageRef.current = createPage;

  const filenameToTitle = (filename: string) => {
    const withoutExtension = filename.replace(/\.md$/i, "");
    return (withoutExtension.trim() || "Imported page")
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  };

  const dismissImportFeedback = () => {
    if (markdownImportTimer.current) window.clearTimeout(markdownImportTimer.current);
    markdownImportTimer.current = null;
    setMarkdownImport({ busy: false, message: null });
  };

  const showImportFeedback = (message: string) => {
    if (markdownImportTimer.current) window.clearTimeout(markdownImportTimer.current);
    markdownImportTimer.current = window.setTimeout(() => {
      markdownImportTimer.current = null;
      setMarkdownImport({ busy: false, message: null });
    }, 5000);
    setMarkdownImport({ busy: false, message });
  };

  const notifyImportError = (message: string) => {
    if (markdownImportTimer.current) window.clearTimeout(markdownImportTimer.current);
    markdownImportTimer.current = null;
    setMarkdownImport({ busy: false, message: null });
    setError(message);
  };

  /**
   * Imports one Markdown file as a new page.
   *
   * - Resolves [[wikilinks]] against existing page titles; missing targets
   *   are offered as new placeholder pages.
   * - Frontmatter fields map to page properties (icon, tags); everything else
   *   is preserved as a visible "Imported properties" block.
   * - Relative links stay plain text (no server to resolve them against);
   *   this is stated in the completion feedback.
   */
  const importMarkdownFile = async (file: File) => {
    setMarkdownImport({ busy: true, message: null });
    try {
      const text = await file.text();
      const fallbackTitle = filenameToTitle(file.name);

      // First pass with no targets to discover wikilinks, then resolve them
      // against existing pages and let the user create placeholders for the rest.
      const discovered = parseMarkdown(text, new Map());
      const titleMap = new Map<string, string>();
      for (const page of pages) {
        if (page.title) titleMap.set(page.title.toLowerCase(), page.id);
      }
      const unresolved = new Map<string, string>();
      for (const link of discovered.wikiLinks) {
        const target = link.source.split("|")[0].trim().toLowerCase();
        if (target && !titleMap.has(target)) unresolved.set(target, link.source.split("|")[0].trim());
      }
      if (unresolved.size > 0) {
        const names = [...unresolved.values()];
        const confirmed = window.confirm(
          `This document links to ${names.length === 1 ? `a page that doesn't exist yet` : `${names.length} pages that don't exist yet`}:\n\n${names.map((name) => `• ${name}`).join("\n")}\n\nCreate ${names.length === 1 ? "it" : "them"} as new empty pages now? Choose Cancel to keep the links unresolved.`,
        );
        if (confirmed) {
          for (const [key, name] of unresolved) {
            const page: Page = {
              id: crypto.randomUUID(),
              title: name,
              content: "<p></p>",
              links: [],
              order: pages.length + unresolved.size + 1,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };
            await db.pages.add(page);
            titleMap.set(key, page.id);
          }
        }
      }

      // Second pass: wikilinks now resolve against existing + placeholder pages.
      const parsed: MarkdownParseResult = parseMarkdown(text, titleMap);

      const frontmatterTitle = parsed.frontmatter.title?.trim();
      const rawTitle = frontmatterTitle || fallbackTitle;
      const existing = pages.find((page) => page.title.toLowerCase() === rawTitle.toLowerCase());
      if (existing) {
        const overwrite = window.confirm(
          `A page named “${existing.title}” already exists.\n\nImport anyway as a new page, or replace the existing page's content?\n\nOK — replace “${existing.title}”\nCancel — import as a separate new page`,
        );
        if (overwrite) {
          if (!await persistPending()) return;
          await db.pages.update(existing.id, { content: parsed.html, links: extractPageLinks(parsed.html), updatedAt: Date.now() });
          setPages((current) => current.map((item) => (item.id === existing.id ? { ...item, content: parsed.html, links: extractPageLinks(parsed.html), updatedAt: Date.now() } : item)));
          setActiveId(existing.id);
          setGraphOpen(false);
          setMobileSidebarOpen(false);
          showImportFeedback(`Updated “${existing.title}” from ${file.name}.`);
          return;
        }
      }

      const supported = new Set(["title", "icon", "tags"]);
      const extra = Object.entries(parsed.frontmatter)
        .filter(([key]) => !supported.has(key) && parsed.frontmatter[key])
        .map(([key, value]) => `${key}: ${value}`);
      const summary: string[] = [];
      if (parsed.wikiLinks.length > 0) summary.push(`${parsed.wikiLinks.length} link${parsed.wikiLinks.length === 1 ? "" : "s"}`);
      if (extra.length > 0) summary.push(`${extra.length} propert${extra.length === 1 ? "y" : "ies"}`);
      const relativePattern = /\[([^\]]+)\]\((?!https?:\/\/|page:|mailto:|#)[^)]*\)/g;
      const relativeCount = (text.match(relativePattern) || []).length;
      if (relativeCount > 0) summary.push(`${relativeCount} relative link${relativeCount === 1 ? "" : "s"} kept as text`);

      const propertiesBlock = extra.length
        ? `<div data-callout="true" data-variant="note"><p><strong>Imported properties</strong></p>${extra.map((item) => `<p>${item}</p>`).join("")}</div>`
        : "";
      const now = Date.now();
      const importId = crypto.randomUUID();
      const page: Page = {
        id: importId,
        title: rawTitle,
        content: `${propertiesBlock}${parsed.html || "<p></p>"}`,
        links: extractPageLinks(`${propertiesBlock}${parsed.html}`),
        icon: parsed.frontmatter.icon?.trim() || undefined,
        tags: parsed.frontmatter.tags?.split(",").map((tag) => tag.trim()).filter(Boolean),
        order: pages.length ? Math.max(...pages.map((item) => item.order)) + 1 : 0,
        createdAt: now,
        updatedAt: now,
      };
      if (!await persistPending()) return;
      await db.pages.add(page);
      setPages((current) => [...current, page].sort((a, b) => a.order - b.order));
      setActiveId(importId);
      setGraphOpen(false);
      setMobileSidebarOpen(false);
      setShowArchived(false);
      setTemplateMenuOpen(false);
      showImportFeedback(
        `Imported “${rawTitle}”${summary.length ? ` — ${summary.join(", ")}` : ""}.`,
      );
    } catch (reason) {
      notifyImportError(
        reason instanceof Error ? `Couldn't import ${file.name}: ${reason.message}` : `Couldn't import ${file.name}. Is it a valid Markdown file?`,
      );
    }
  };
  const importMarkdownFileRef = useRef(importMarkdownFile);
  importMarkdownFileRef.current = importMarkdownFile;

  const handleImportFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void importMarkdownFileRef.current(file);
  };

  /**
   * Exports the active page as a downloadable Markdown (.md) file.
   *
   * - Internal page links become [[Page Title]] wikilinks, matching import.
   * - Page properties are emitted as quoted YAML frontmatter.
   * - Blocks without a Markdown equivalent are wrapped in HTML comments so
   *   nothing is dropped silently.
   */
  const exportMarkdownPage = async () => {
    if (!activePage) return;
    if (!await persistPending()) return;
    try {
      const page = pages.find((item) => item.id === activePage.id) ?? activePage;
      const titleForId = (id: string) => pages.find((item) => item.id === id)?.title;
      const markdown = htmlToMarkdown(page.content, { titleForId });
      const frontmatter = buildFrontmatter([
        ["icon", page.icon],
        ["tags", page.tags?.join(", ")],
        ["folder", page.folder],
      ], page.title || "Untitled");
      const full = `${frontmatter}\n\n${markdown}`;
      const blob = new Blob([full.replace(/\n{3,}$/, "\n")], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = safePageFilename(page.title);
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      const degraded = /<!-- archeon: unsupported block -->/.test(markdown);
      const warnings: string[] = [];
      if (degraded) warnings.push("some blocks had no Markdown equivalent and were kept as HTML comments");
      if (page.parentId) warnings.push("sub-page nesting isn't represented in Markdown");
      if (page.collection) warnings.push("collection data isn't exported yet");
      if (page.cover) warnings.push("the page cover isn't exported");
      setPageMenuOpen(false);
      showImportFeedback(`Exported “${page.title || "Untitled"}” as Markdown${warnings.length ? ` — ${warnings.join("; ")}.` : "."}`);
    } catch (reason) {
      notifyImportError(
        reason instanceof Error ? `Couldn't export this page: ${reason.message}` : "Couldn't export this page.",
      );
    }
  };
  const exportMarkdownPageRef = useRef(exportMarkdownPage);
  exportMarkdownPageRef.current = exportMarkdownPage;

  const updateCollection = async (collection: Collection) => {
    if (!activePage || !activePage.collection) return;
    try {
      await db.pages.update(activePage.id, { collection, updatedAt: Date.now() });
      setPages((current) => current.map((item) => (item.id === activePage.id ? { ...item, collection, updatedAt: Date.now() } : item)));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't save the collection: ${reason.message}` : "Couldn't save the collection.");
    }
  };

  const renamePage = async (page: Page, value: string) => {
    const nextTitle = value.trim() || "Untitled";
    if (page.id === activePage?.id) setTitle(nextTitle);
    if (nextTitle === (page.title || "Untitled")) return;
    try {
      if (page.id === activeIdRef.current && !await persistPending()) return;
      const currentPages = await db.pages.toArray();
      const currentPage = currentPages.find((item) => item.id === page.id);
      if (!currentPage) throw new Error("The page no longer exists.");
      const oldTitle = currentPage.title || "Untitled";
      const updates = currentPages.map((item) => {
        if (item.id === currentPage.id) return { ...item, title: nextTitle, updatedAt: Date.now() };
        const document = new DOMParser().parseFromString(item.content, "text/html");
        let changed = false;
        document.querySelectorAll("a[href]").forEach((anchor) => {
          if (anchor.getAttribute("href") === `page://${currentPage.id}` && anchor.textContent?.trim() === oldTitle) {
            anchor.textContent = nextTitle;
            changed = true;
          }
        });
        return changed ? { ...item, content: document.body.innerHTML, updatedAt: Date.now() } : item;
      });
      await db.transaction("rw", db.pages, async () => {
        await Promise.all(updates
          .filter((item, index) => item !== currentPages[index])
          .map((item) => db.pages.put(item)));
      });
      setPages([...updates].sort((a, b) => a.order - b.order));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't rename this page: ${reason.message}` : "Couldn't rename this page.");
    }
  };

  const deletePage = async (page: Page) => {
    if (!window.confirm(`Delete “${page.title || "Untitled"}”? This can't be undone.`)) return;
    try {
      if (!await persistPending()) return;
      const currentPages = await db.pages.toArray();
      const remaining = currentPages.filter((item) => item.id !== page.id).map((item) => {
        const document = new DOMParser().parseFromString(item.content, "text/html");
        document.querySelectorAll("a[href]").forEach((anchor) => {
          if (anchor.getAttribute("href") === `page://${page.id}`) {
            anchor.replaceWith(document.createTextNode(anchor.textContent || page.title || "Deleted page"));
          }
        });
        const parentId = item.parentId === page.id ? undefined : item.parentId;
        const content = document.body.innerHTML;
        return {
          ...item,
          content,
          links: extractPageLinks(content),
          parentId,
        };
      });
      await db.transaction("rw", db.pages, async () => {
        await db.pages.delete(page.id);
        await db.pages.bulkPut(remaining);
      });
      const orderedRemaining = remaining.sort((a, b) => a.order - b.order);
      setPages(orderedRemaining);
      if (activeId === page.id) {
        // Last page deleted → land on Home; otherwise open the next page.
        setActiveId(orderedRemaining.find((item) => !item.archivedAt)?.id ?? null);
        setGraphOpen(false);
      }
      setPageMenuOpen(false);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't delete this page: ${reason.message}` : "Couldn't delete this page.");
    }
  };

  const duplicatePage = async (page: Page) => {
    try {
      if (!await persistPending()) return;
      const source = await db.pages.get(page.id);
      if (!source) throw new Error("The page no longer exists.");
      const now = Date.now();
      const copy: Page = {
        ...source,
        id: crypto.randomUUID(),
        title: `${source.title || "Untitled"} copy`,
        links: [...source.links],
        collection: source.collection ? cloneCollection(source.collection) : undefined,
        favorite: false,
        archivedAt: undefined,
        order: Math.max(-1, ...pages.map((item) => item.order)) + 1,
        createdAt: now,
        updatedAt: now,
      };
      await db.pages.add(copy);
      setPages((current) => [...current, copy].sort((a, b) => a.order - b.order));
      setActiveId(copy.id);
      setPageMenuOpen(false);
      setShowArchived(false);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't duplicate this page: ${reason.message}` : "Couldn't duplicate this page.");
    }
  };

  const archivePage = async (page: Page) => {
    try {
      if (!await persistPending()) return;
      const archivedAt = Date.now();
      await db.pages.update(page.id, { archivedAt });
      setPages((current) => current.map((item) => item.id === page.id ? { ...item, archivedAt } : item));
      setPageMenuOpen(false);
      setShowArchived(false);
      if (activeId === page.id) {
        const nextPage = pages.find((item) => item.id !== page.id && !item.archivedAt);
        setActiveId(nextPage?.id ?? null);
      }
      setGraphOpen(false);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't archive this page: ${reason.message}` : "Couldn't archive this page.");
    }
  };

  const restorePage = async (page: Page) => {
    try {
      await db.pages.update(page.id, { archivedAt: undefined });
      setPages((current) => current.map((item) => item.id === page.id ? { ...item, archivedAt: undefined } : item));
      setActiveId(page.id);
      setShowArchived(false);
      setMobileSidebarOpen(false);
      setPageMenuOpen(false);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't restore this page: ${reason.message}` : "Couldn't restore this page.");
    }
  };

  const toggleFavorite = async (page: Page) => {
    const favorite = !page.favorite;
    try {
      await db.pages.update(page.id, { favorite });
      setPages((current) => current.map((item) => item.id === page.id ? { ...item, favorite } : item));
      setPageMenuOpen(false);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't update favorite: ${reason.message}` : "Couldn't update favorite.");
    }
  };

  const movePage = async (page: Page, direction: -1 | 1) => {
    const siblings = pages
      .filter((item) => !item.archivedAt && item.parentId === page.parentId)
      .sort((a, b) => a.order - b.order);
    const index = siblings.findIndex((item) => item.id === page.id);
    const destination = index + direction;
    if (index < 0 || destination < 0 || destination >= siblings.length) return;
    [siblings[index], siblings[destination]] = [siblings[destination], siblings[index]];
    const orderById = new Map(siblings.map((item, position) => [item.id, position]));
    const next = [...pages].map((item) =>
      orderById.has(item.id) ? { ...item, order: orderById.get(item.id)! } : item,
    );
    try {
      await db.transaction("rw", db.pages, async () => {
        await Promise.all([...orderById].map(([id, order]) => db.pages.update(id, { order })));
      });
      setPages(next);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't reorder pages: ${reason.message}` : "Couldn't reorder pages.");
    }
  };

  const saveGraphPosition = useCallback(async (id: string, graphPosition: { x: number; y: number }) => {
    try {
      await db.pages.update(id, { graphPosition });
      setPages((current) => current.map((page) => page.id === id ? { ...page, graphPosition } : page));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error
        ? `Couldn't save this page's graph position: ${reason.message}`
        : "Couldn't save this page's graph position.");
    }
  }, []);

  const savePageOrganization = async (page: Page, folderValue: string, tagsValue: string, parentValue: string) => {
    const folder = folderValue.trim();
    const tags = [...new Set(tagsValue.split(",").map((tag) => tag.trim()).filter(Boolean))];
    const parentId = parentValue || undefined;
    const descendants = getDescendantIds(page.id, pages);
    if (parentId === page.id || (parentId && descendants.has(parentId))) {
      setError("A page can't be moved inside itself.");
      return;
    }
    try {
      await db.pages.update(page.id, {
        folder: folder || undefined,
        tags: tags.length ? tags : undefined,
        parentId,
      });
      setPages((current) => current.map((item) => item.id === page.id
        ? { ...item, folder: folder || undefined, tags: tags.length ? tags : undefined, parentId }
        : item));
      setPageMenuOpen(false);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't save page organization: ${reason.message}` : "Couldn't save page organization.");
    }
  };

  const navigateHome = () => {
    setGraphOpen(false);
    setShowArchived(false);
    setMobileSidebarOpen(false);
    // Home is a built-in view, not a seeded page — leave no page active.
    setActiveId(null);
  };
  navigateHomeRef.current = navigateHome;

  const addPageLink = (page: Page) => {
    if (!editor) return;
    editor
      .chain()
      .focus()
      .insertContent({
        type: "text",
        text: page.title || "Untitled",
        marks: [{ type: "link", attrs: { href: `page://${page.id}` } }],
      })
      .run();
    setLinkMenuOpen(false);
  };

  /** Removes the leftover "[[" from the document when the picker is closed without a choice. */
  const removeLinkBrackets = (view: EditorView) => {
    const state = linkPickerRef.current;
    if (!state) return;
    const doc = view.state.doc;
    const end = Math.min(state.from, doc.content.size);
    // state.from points just after the "[[" that opened the picker.
    if (end >= 2) {
      const before = doc.textBetween(end - 2, end);
      if (before === "[[") {
        view.dispatch(view.state.tr.delete(end - 2, end));
      }
    }
  };

  const closeLinkPicker = (view: EditorView | null, removeBrackets = true) => {
    if (removeBrackets && view) removeLinkBrackets(view);
    setLinkPicker(null);
  };

  const insertPickedLink = (pageId: string) => {
    const state = linkPickerRef.current;
    if (!state || !editor) return;
    const page = pages.find((item) => item.id === pageId);
    if (!page) return;
    removeLinkBrackets(editor.view);
    editor
      .chain()
      .focus()
      .insertContent({
        type: "text",
        text: page.title || "Untitled",
        marks: [{ type: "link", attrs: { href: `page://${page.id}` } }],
      })
      .run();
    setLinkPicker(null);
  };

  const handleLinkPickerKeydown = (event: KeyboardEvent, view: EditorView): boolean | null => {
    const state = linkPickerRef.current;
    if (!state) return null;
    const items = filterLinkPages(linkPickerPages, state.query);
    if (event.key === "ArrowDown") {
      if (items.length) setLinkPicker((current) => current && { ...current, index: (current.index + 1) % items.length });
      return true;
    }
    if (event.key === "ArrowUp") {
      if (items.length) setLinkPicker((current) => current && { ...current, index: (current.index - 1 + items.length) % items.length });
      return true;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      if (items.length) {
        insertPickedLink(items[Math.min(state.index, items.length - 1)].id);
      } else {
        closeLinkPicker(view);
      }
      return true;
    }
    if (event.key === "Backspace") {
      if (!state.query) {
        removeLinkBrackets(view);
        setLinkPicker(null);
      } else {
        setLinkPicker((current) => current && { ...current, query: current.query.slice(0, -1), index: 0 });
      }
      return true;
    }
    if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      setLinkPicker((current) => current && { ...current, query: current.query + event.key, index: 0 });
      return true;
    }
    return null;
  };

  const insertBlock = (block: string) => {
    if (!editor) return;
    const chain = editor.chain().focus();
    switch (block) {
      case "paragraph": chain.setParagraph().run(); break;
      case "heading1": chain.setHeading({ level: 1 }).run(); break;
      case "heading2": chain.setHeading({ level: 2 }).run(); break;
      case "heading3": chain.setHeading({ level: 3 }).run(); break;
      case "bullet": chain.toggleBulletList().run(); break;
      case "ordered": chain.toggleOrderedList().run(); break;
      case "checklist": chain.toggleTaskList().run(); break;
      case "quote": chain.toggleBlockquote().run(); break;
      case "toggle": chain.setDetails().run(); break;
      case "toggleHeading1": setToggleHeading(editor, 1); break;
      case "toggleHeading2": setToggleHeading(editor, 2); break;
      case "toggleHeading3": setToggleHeading(editor, 3); break;
      case "image": chain.insertImageBlock().run(); break;
      case "toc": chain.insertTableOfContents().run(); break;
      case "callout": chain.setCallout().selectParentNode().run(); break;
      case "code": chain.toggleCodeBlock().run(); break;
      case "divider": chain.setHorizontalRule().run(); break;
      case "table": chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); break;
      case "date": chain.insertContent({ type: "pageDate", attrs: { date: localDateValue() } }).run(); break;
      case "link": setLinkMenuOpen(true); break;
      case "duplicate": duplicateCurrentBlock(editor.view); break;
      case "underline": chain.toggleUnderline().run(); break;
      case "highlight": chain.toggleHighlight({ color: "#fff3ad" }).run(); break;
    }
    setSlashMenuOpen(false);
    setSlashQuery("");
    setSlashIndex(0);
  };
  insertBlockRef.current = insertBlock;

  const activeDescendantIds = activePage ? getDescendantIds(activePage.id, pages) : new Set<string>();
  const livePages = useMemo(() => pages.filter((page) => !page.archivedAt), [pages]);
  const archivedPages = useMemo(() => pages.filter((page) => Boolean(page.archivedAt)), [pages]);
  const commandList: CommandItem[] = useMemo(() => {
    const items: CommandItem[] = [
      {
        id: "find-page",
        label: "Find a page",
        keywords: "search switcher open page find",
        shortcut: SHORTCUTS.findPage,
        Icon: Search,
        run: () => setQuickSwitcherOpen(true),
      },
      {
        id: "new-page",
        label: "Create a new page",
        keywords: "new create page add note",
        shortcut: SHORTCUTS.newPage,
        Icon: FilePlus2,
        run: () => createPageRef.current?.(),
      },
      {
        id: "import-markdown",
        label: "Import Markdown file",
        keywords: "import markdown md file upload open",
        Icon: FileUp,
        run: () => setImportFileInputOpen(true),
      },
      {
        id: "export-markdown",
        label: "Export current page as Markdown",
        keywords: "export markdown md file download save",
        Icon: FileDown,
        run: () => void exportMarkdownPageRef.current?.(),
      },
      {
        id: "go-home",
        label: "Go to Home",
        keywords: "home dashboard start",
        shortcut: SHORTCUTS.goHome,
        Icon: Home,
        run: () => navigateHomeRef.current?.(),
      },
      {
        id: "go-back",
        label: "Go back",
        keywords: "history back previous navigate",
        shortcut: SHORTCUTS.back,
        Icon: ArrowLeft,
        run: () => goBack(),
      },
      {
        id: "go-forward",
        label: "Go forward",
        keywords: "history forward next navigate",
        shortcut: SHORTCUTS.forward,
        Icon: ChevronRight,
        run: () => goForward(),
      },
      {
        id: "toggle-sidebar",
        label: sidebarOpen ? "Hide sidebar" : "Show sidebar",
        keywords: "sidebar toggle collapse expand panels",
        shortcut: SHORTCUTS.toggleSidebar,
        Icon: PanelLeftClose,
        run: () => toggleSidebar(),
      },
      {
        id: "open-graph",
        label: graphOpen ? "Leave graph view" : "Open graph view",
        keywords: "graph view connections links network",
        Icon: GitFork,
        run: () => setGraphOpen((open) => !open),
      },
      {
        id: "show-archived",
        label: showArchived ? "Hide archived pages" : "Show archived pages",
        keywords: "archive archived show hide pages",
        Icon: Archive,
        run: () => setShowArchived((show) => !show),
      },
      {
        id: "focus-editor",
        label: "Focus editor",
        keywords: "focus editor cursor write text",
        shortcut: SHORTCUTS.focusEditor,
        Icon: FileText,
        run: () => editor?.chain().focus("start").run(),
      },
      {
        id: "theme-light",
        label: "Switch to light theme",
        keywords: "theme light mode color appearance",
        Icon: Sun,
        run: () => onChangeThemeMode("light"),
      },
      {
        id: "theme-dark",
        label: "Switch to dark theme",
        keywords: "theme dark mode color appearance",
        Icon: Moon,
        run: () => onChangeThemeMode("dark"),
      },
      {
        id: "theme-system",
        label: "Use system theme",
        keywords: "theme system auto mode color appearance",
        Icon: Monitor,
        run: () => onChangeThemeMode("system"),
      },
    ];
    return items;
  }, [sidebarOpen, graphOpen, showArchived, editor, goBack, goForward, toggleSidebar, onChangeThemeMode]);
  const linkPickerPages: LinkPickerPage[] = useMemo(
    () =>
      activePage
        ? [
            ...livePages
              .filter((page) => page.id !== activePage.id)
              .map((page) => ({ id: page.id, title: page.title || "Untitled", icon: page.icon, archived: false })),
            ...archivedPages
              .filter((page) => page.id !== activePage.id)
              .map((page) => ({ id: page.id, title: page.title || "Untitled", icon: page.icon, archived: true })),
          ]
        : [],
    [livePages, archivedPages, activePage],
  );
  const listedPages = showArchived ? archivedPages : livePages;
  const visiblePages = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return listedPages;
    return listedPages.filter((page) =>
      (page.title || "Untitled").toLowerCase().includes(query) || getPlainText(page.content).includes(query),
    );
  }, [listedPages, search]);
  const sidebarRows = useMemo(() => {
    const sorted = [...visiblePages].sort((a, b) => a.order - b.order);
    if (showArchived || search.trim()) return sorted.map((page) => ({ page, depth: 0, hasChildren: false }));
    const ids = new Set(sorted.map((page) => page.id));
    const childrenByParent = new Map<string, Page[]>();
    for (const page of sorted) {
      if (!page.parentId || !ids.has(page.parentId)) continue;
      const children = childrenByParent.get(page.parentId) ?? [];
      children.push(page);
      childrenByParent.set(page.parentId, children);
    }
    const rows: { page: Page; depth: number; hasChildren: boolean }[] = [];
    const visited = new Set<string>();
    // Descendants hidden behind a collapsed ancestor must not reappear via the orphan fallback below.
    const suppressed = new Set<string>();
    const suppressDescendants = (page: Page) => {
      for (const child of childrenByParent.get(page.id) ?? []) {
        suppressed.add(child.id);
        suppressDescendants(child);
      }
    };
    const visit = (page: Page, depth: number) => {
      if (visited.has(page.id)) return;
      visited.add(page.id);
      const hasChildren = (childrenByParent.get(page.id) ?? []).length > 0;
      rows.push({ page, depth, hasChildren });
      if (collapsedIds.has(page.id)) {
        suppressDescendants(page);
        return;
      }
      for (const child of childrenByParent.get(page.id) ?? []) visit(child, depth + 1);
    };
    for (const page of sorted) {
      if (!page.parentId || !ids.has(page.parentId)) visit(page, 0);
    }
    for (const page of sorted) {
      if (!suppressed.has(page.id)) visit(page, 0);
    }
    return rows;
  }, [search, showArchived, visiblePages, collapsedIds]);
  const favoritePages = livePages.filter((page) => page.favorite && !search.trim());
  const breadcrumbTrail = useMemo(() => {
    if (!activePage) return [] as Page[];
    const trail: Page[] = [];
    let current: Page | undefined = activePage;
    const seen = new Set<string>();
    while (current && current.parentId && !seen.has(current.id)) {
      seen.add(current.id);
      const parent: Page | undefined = livePages.find((page) => page.id === current!.parentId);
      if (!parent || seen.has(parent.id)) break;
      trail.unshift(parent);
      current = parent;
    }
    return trail;
  }, [activePage, livePages]);
  const recentPages = [...livePages]
    .filter((page) => page.id !== activePage?.id)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 3);
  const backlinks = activePage
    ? pages.filter((page) => page.id !== activePage.id && page.links.includes(activePage.id))
    : [];
  const openTasks = useMemo(() => {
    // Home aggregates open tasks across the whole workspace.
    return livePages.reduce((total, page) => total + countOpenTasks(page.content), 0);
  }, [livePages]);
  const totalLinks = livePages.reduce(
    (total, page) => total + page.links.filter((link) => livePages.some((item) => item.id === link)).length,
    0,
  );
  // Template picks for the Home view: blank first, then the most useful shapes.
  const homeTemplates = ["blank", "notes", "tasks", "journal", "tracker"].map((id) => {
    const template = pageTemplates.find((item) => item.id === id) ?? pageTemplates[0];
    const meta = templateMeta.find((item) => item.id === template.id) ?? templateMeta[0];
    return { id: template.id, meta };
  });
  const homeRecentPages = [...livePages].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);

  if (loading) {
    return (
      <div className="loading-screen" role="status">
        <span className="brand-mark"><span /></span>
        <span>Opening your workspace</span>
      </div>
    );
  }

  return (
    <div className={`app-shell ${!sidebarOpen ? "sidebar-collapsed" : ""} ${sidebarResizing ? "sidebar-resizing" : ""}`}>
      {mobileSidebarOpen && (
        <button
          type="button"
          className="mobile-backdrop"
          aria-label="Close page menu"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}
      <aside
        className={`sidebar ${mobileSidebarOpen ? "mobile-open" : ""}`}
        style={!window.matchMedia("(max-width: 760px)").matches && sidebarOpen ? { width: sidebarWidth, flexBasis: sidebarWidth } : undefined}
      >
        <div className="sidebar-top">
          <button type="button" className="brand-button" onClick={navigateHome} aria-label="Archeon home">
            <span className="brand-mark"><span /></span>
            <span className="brand-name">archeon</span>
            <span className="brand-edition">PERSONAL</span>
          </button>
          <button
            type="button"
            className="icon-button sidebar-collapse-button"
            aria-label="Collapse sidebar"
            title={`Collapse sidebar (${SHORTCUTS.toggleSidebar})`}
            onClick={() => setSidebarOpen(false)}
          >
            <PanelLeftClose size={16} />
          </button>
          <button
            type="button"
            className="icon-button mobile-close-button"
            aria-label="Close menu"
            onClick={() => setMobileSidebarOpen(false)}
          >
            <X size={17} />
          </button>
        </div>

        <div className="sidebar-actions">
          <button
            type="button"
            className={`nav-item ${!graphOpen && !showArchived && activeId === null ? "nav-item-active" : ""}`}
            onClick={navigateHome}
          >
            <Home size={15} strokeWidth={1.8} />
            <span>Home</span>
            <span className="shortcut"><Command size={11} /> 1</span>
          </button>
          <button
            type="button"
            className={`nav-item ${graphOpen ? "nav-item-active" : ""}`}
            onClick={() => { void persistPending().then((saved) => { if (saved) { setGraphOpen(true); setMobileSidebarOpen(false); } }); }}
          >
            <GitFork size={15} strokeWidth={1.8} />
            <span>Graph view</span>
            <span className="nav-trailing">{livePages.length}</span>
          </button>
          <button
            type="button"
            className={`nav-item ${showArchived ? "nav-item-active" : ""}`}
            onClick={() => { setShowArchived((value) => !value); setGraphOpen(false); setSearch(""); }}
            aria-pressed={showArchived}
          >
            <Archive size={15} strokeWidth={1.8} />
            <span>{showArchived ? "Back to pages" : "Archive"}</span>
            <span className="nav-trailing">{archivedPages.length}</span>
          </button>
        </div>

        <div className="pages-section">
          <label className="search-field">
            <Search size={14} />
            <input
              ref={searchInputRef}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Find a page"
              aria-label="Find a page"
            />
            {search && (
              <button type="button" className="search-clear" onClick={() => setSearch("")} aria-label="Clear search">
                <X size={12} />
              </button>
            )}
          </label>
          {preferences.sidebarSections.map((section: SidebarSection) => {
            if (showArchived || search) {
              if (section !== "pages") return null;
            }
            if (section === "favorites") {
              if (showArchived || search || favoritePages.length === 0) return null;
              return (
                <section key="favorites" className="favorites-section" aria-label="Favorite pages">
                  <div className="section-subheading">FAVORITES</div>
                  {favoritePages.map((page) => (
                    <button type="button" key={page.id} className={`nav-item favorite-nav-item ${!graphOpen && activeId === page.id ? "nav-item-active" : ""}`} onClick={() => openPage(page.id)}>
                      <PageDot active={!graphOpen && activeId === page.id} />
                      <span>{page.title || "Untitled"}</span>
                    </button>
                  ))}
                </section>
              );
            }
            return (
              <Fragment key="pages">
                <div className="section-heading">
                  <span>{showArchived ? "ARCHIVED PAGES" : "YOUR PAGES"}</span>
                  <button type="button" className="icon-button add-page-icon" onClick={() => setTemplateMenuOpen((open) => !open)} aria-label="Create a new page" title={`New page (${SHORTCUTS.newPage})`} aria-expanded={templateMenuOpen}>
                    <Plus size={15} />
                  </button>
                </div>
                <nav className="page-list" aria-label="Your pages">
            {sidebarRows.length === 0 ? (
              <p className="no-results">{search ? "No matching pages" : "No pages yet"}</p>
            ) : (
              sidebarRows.map(({ page, depth, hasChildren }) => {
                const isCollapsed = collapsedIds.has(page.id);
                const siblingCount = pages.filter((item) => !item.archivedAt && item.parentId === page.parentId).length;
                const siblingIndex = pages
                  .filter((item) => !item.archivedAt && item.parentId === page.parentId)
                  .sort((a, b) => a.order - b.order)
                  .findIndex((item) => item.id === page.id);
                return (
                  <div
                    className={`page-row-wrap ${hasChildren ? "page-row-with-children" : "page-row-no-children"} ${!showArchived && !search ? "page-row-has-add-child" : ""}`}
                    key={page.id}
                  >
                    <button
                      type="button"
                      className={`nav-item page-nav-item ${!graphOpen && activeId === page.id ? "nav-item-active" : ""}`}
                      style={{ paddingLeft: `${9 + Math.min(depth, 5) * 14}px` }}
                      onClick={() => { setGraphOpen(false); openPage(page.id); }}
                    >
                      {!showArchived && !search && hasChildren ? (
                        <span
                          role="button"
                          tabIndex={0}
                          className={`page-chevron ${isCollapsed ? "page-chevron-collapsed" : ""}`}
                          aria-label={isCollapsed ? `Expand ${page.title || "Untitled"}` : `Collapse ${page.title || "Untitled"}`}
                          aria-expanded={!isCollapsed}
                          title={isCollapsed ? "Expand sub-pages" : "Collapse sub-pages"}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggleCollapsed(page.id);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              toggleCollapsed(page.id);
                            }
                          }}
                        >
                          <ChevronDown size={13} />
                        </span>
                      ) : (
                        <span className="page-chevron" aria-hidden="true" style={{ visibility: "hidden" }}><ChevronDown size={13} /></span>
                      )}
                      {showArchived ? <Archive size={13} /> : <PageDot active={!graphOpen && activeId === page.id} />}
                      <span className="page-nav-title">{page.title || "Untitled"}</span>
                    </button>
                    {showArchived ? (
                      <button type="button" className="page-restore" aria-label={`Restore ${page.title || "Untitled"}`} title="Restore page" onClick={() => void restorePage(page)}><Archive size={12} /></button>
                    ) : !search.trim() ? (
                      <>
                        <button
                          type="button"
                          className="page-add-child"
                          aria-label={`Add a page inside ${page.title || "Untitled"}`}
                          title="Add a sub-page"
                          onClick={() => void createPage("blank", page.id)}
                        >
                          <Plus size={12} />
                        </button>
                        <button
                          type="button"
                          className="page-row-trigger"
                          aria-label={`${page.title || "Untitled"} — more actions`}
                          title="More actions"
                          onClick={(event) => {
                            event.stopPropagation();
                            setRowMenuAnchor(event.currentTarget as HTMLElement);
                            setRowMenuPageId((current) => (current === page.id ? null : page.id));
                          }}
                        >
                          <MoreHorizontal size={14} />
                        </button>
                        {rowMenuPageId === page.id && (
                          <PageRowMenu
                            page={page}
                            anchor={rowMenuAnchor}
                            moveTargets={livePages
                              .filter((item) => item.id !== page.id && !getDescendantIds(page.id, pages).has(item.id))
                              .sort((a, b) => a.order - b.order)
                              .map((item) => ({ id: item.id, label: item.title || "Untitled" }))}
                            onRename={(target, value) => void renamePage(target, value)}
                            onReorder={(target, direction) => void movePage(target, direction)}
                            canMoveUp={siblingIndex > 0}
                            canMoveDown={siblingIndex < siblingCount - 1}
                            onDuplicate={(target) => void duplicatePage(target)}
                            onToggleFavorite={(target) => void toggleFavorite(target)}
                            onArchive={(target) => void archivePage(target)}
                            onDelete={(target) => void deletePage(target)}
                            onMove={(target, parentId) => {
                              const descendants = getDescendantIds(target.id, pages);
                              if (parentId === target.id || (parentId && descendants.has(parentId))) {
                                setError("A page can't be moved inside itself.");
                                return;
                              }
                              void savePageOrganization(target, target.folder ?? "", target.tags?.join(", ") ?? "", parentId ?? "");
                            }}
                            onClose={() => setRowMenuPageId(null)}
                          />
                        )}
                      </>
                    ) : null}
                  </div>
                );
              })
            )}
          </nav>
              </Fragment>
            );
          })}
          {!showArchived && (
            <div className="new-page-popover-wrap">
              <button type="button" className="new-page-link" onClick={() => setTemplateMenuOpen((open) => !open)} aria-expanded={templateMenuOpen}>
                <FilePlus2 size={14} />
                <span>New page or template</span>
              </button>
              {templateMenuOpen && (
                <div className="template-picker" role="menu" aria-label="Choose a page template">
              <button type="button" role="menuitem" onClick={() => {
                setTemplateMenuOpen(false);
                setImportFileInputOpen(true);
              }}>
                <FileUp size={14} />
                <span>
                  <strong>Import Markdown</strong>
                  <small>Turn a .md file into a page</small>
                </span>
              </button>
              <div className="page-row-menu-separator" />
              {pageTemplates.map((template) => {
                const meta = templateMeta.find((item) => item.id === template.id);
                return (
                  <button type="button" role="menuitem" key={template.id} onClick={() => void createPage(template.id)}>
                    <TemplateIcon icon={meta?.icon ?? "blank"} size={14} />
                    <span>
                      <strong>{meta?.title ?? template.title}</strong>
                      <small>{meta?.description ?? template.description}</small>
                    </span>
                    {meta?.isCollection && <span className="template-badge">collection</span>}
                  </button>
                );
              })}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="sidebar-footer">
          <span className="local-dot" />
          <span>Private on this device</span>
          <div className="sidebar-menu">
            <button
              type="button"
              className="icon-button footer-more"
              aria-label="Customize sidebar and defaults"
              title="Customize sidebar"
              aria-haspopup="menu"
              aria-expanded={sidebarMenuOpen}
              onClick={(event) => {
                event.stopPropagation();
                setSidebarMenuOpen((open) => !open);
              }}
            >
              <MoreHorizontal size={15} />
            </button>
            {sidebarMenuOpen && (
              <SidebarSettingsPopover
                preferences={preferences}
                onChange={(next) => {
                  setPreferences(next);
                  savePreferences(next);
                }}
                onClose={() => setSidebarMenuOpen(false)}
              />
            )}
          </div>
        </div>
        <div
          className="sidebar-resize-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          tabIndex={0}
          title="Drag to resize sidebar"
          onPointerDown={onSidebarResizeStart}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              const delta = event.key === "ArrowLeft" ? -14 : 14;
              setSidebarWidth((w) => {
                const next = Math.min(420, Math.max(210, w + delta));
                try {
                  localStorage.setItem("archeon.sidebarWidth", String(next));
                } catch {
                  // ignore
                }
                return next;
              });
            }
          }}
        />
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="breadcrumbs">
            <button type="button" className="icon-button mobile-menu-button" onClick={() => setMobileSidebarOpen(true)} aria-label="Open page menu">
              <Menu size={18} />
            </button>
            {!sidebarOpen && (
              <button type="button" className="icon-button desktop-menu-button" onClick={() => setSidebarOpen(true)} aria-label="Show sidebar">
                <PanelLeftClose size={16} />
              </button>
            )}
            <button type="button" className="breadcrumb-workspace breadcrumb-link" onClick={navigateHome}>My workspace</button>
            {graphOpen ? (
              <span className="breadcrumb-current">Graph view</span>
            ) : activePage ? (
              <>
                {breadcrumbTrail.map((parent) => (
                  <Fragment key={parent.id}>
                    <span className="breadcrumb-slash">/</span>
                    <button type="button" className="breadcrumb-link" onClick={() => openPage(parent.id)}>
                      {parent.icon && <span className="breadcrumb-icon" aria-hidden="true">{parent.icon}</span>}
                      <span>{parent.title || "Untitled"}</span>
                    </button>
                  </Fragment>
                ))}
                <span className="breadcrumb-slash">/</span>
                <span className="breadcrumb-current">
                  {activePage.icon && <span className="breadcrumb-icon" aria-hidden="true">{activePage.icon}</span>}
                  {activePage.title || "Untitled"}
                </span>
              </>
            ) : (
              <span className="breadcrumb-current">Home</span>
            )}
          </div>
          <div className="topbar-right">
            <div className="history-buttons" role="group" aria-label="Navigate pages">
              <button
                type="button"
                className="icon-button"
                aria-label="Go back"
                title={`Go back (${SHORTCUTS.back})`}
                disabled={historyPosition.back === 0}
                onClick={goBack}
              >
                <ArrowLeft size={15} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label="Go forward"
                title={`Go forward (${SHORTCUTS.forward})`}
                disabled={historyPosition.forward === 0}
                onClick={goForward}
              >
                <ChevronRight size={15} />
              </button>
            </div>
            <button
              type="button"
              className="icon-button theme-toggle quick-switcher-button"
              aria-label="Find a page (Ctrl or Command K)"
              title={`Find a page (${SHORTCUTS.findPage})`}
              onClick={() => setQuickSwitcherOpen(true)}
            >
              <Search size={15} />
              <span className="quick-switcher-hint">{SHORTCUTS.findPage}</span>
            </button>
            <button
              type="button"
              className="icon-button theme-toggle quick-switcher-button"
              aria-label="Command panel (Ctrl, Shift and P)"
              title={`Command panel (${SHORTCUTS.commandPanel})`}
              onClick={() => setCommandPanelOpen(true)}
            >
              <Command size={15} />
              <span className="quick-switcher-hint">{SHORTCUTS.commandPanel}</span>
            </button>
            <div className={`save-status ${saving ? "save-status-saving" : ""}`} role="status">
              {saving ? <LoaderCircle size={13} className="spin" /> : <Check size={13} />}
              <span>{saving ? "Saving" : "Saved"}</span>
            </div>
            <span className="topbar-divider" />
            <div className={`theme-menu ${themeMenuOpen ? "theme-menu-open" : ""}`}>
              <button
                type="button"
                className="icon-button theme-toggle"
                aria-label="Choose theme"
                title="Choose theme"
                aria-haspopup="menu"
                aria-expanded={themeMenuOpen}
                onClick={(event) => {
                  event.stopPropagation();
                  setThemeMenuOpen((open) => !open);
                }}
              >
                {theme === "light" ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              {themeMenuOpen && (
                <div className="popover theme-popover" role="menu" aria-label="Theme">
                  {(["light", "dark", "system"] as ThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      role="menuitemradio"
                      aria-checked={themeMode === mode}
                      className={`popover-action ${themeMode === mode ? "popover-action-active" : ""}`}
                      onClick={() => {
                        onChangeThemeMode(mode);
                        setThemeMenuOpen(false);
                      }}
                    >
                      {mode === "light" ? <Sun size={14} /> : mode === "dark" ? <Moon size={14} /> : <Monitor size={14} />}
                      {mode === "light" ? "Light" : mode === "dark" ? "Dark" : "System"}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="user-menu">
              <button
                type="button"
                className="avatar"
                style={{
                  color: PROFILE_ACCENT_COLORS[profile.accent],
                  borderColor: `${PROFILE_ACCENT_COLORS[profile.accent]}66`,
                  background: `${PROFILE_ACCENT_COLORS[profile.accent]}1a`,
                }}
                aria-label={userName ? `${userName}'s workspace — open account menu` : "Personal workspace — open account menu"}
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                onClick={(event) => {
                  event.stopPropagation();
                  setUserMenuOpen((open) => !open);
                }}
              >
                {(profile.displayName || userName || "A").trim().charAt(0).toUpperCase()}
              </button>
              {userMenuOpen && (
                <div className="user-popover" role="menu">
                  <div className="user-popover-name">{profile.displayName || userName || "Local workspace"}</div>
                  <div className="user-popover-hint">
                    {userName ? "Sync account · private on this device" : "Private on this device"}
                  </div>
                  <button type="button" role="menuitem" className="user-popover-link" onClick={() => {
                    setUserMenuOpen(false);
                    setSettingsOpen(true);
                  }}>
                    <Settings size={13} /> Settings & profile
                  </button>
                  <button type="button" role="menuitem" className="user-popover-link" onClick={() => {
                    setUserMenuOpen(false);
                    setShortcutHelpOpen(true);
                  }}>
                    <Command size={13} /> Keyboard shortcuts
                    <span className="user-popover-keys">{SHORTCUTS.shortcutHelp}</span>
                  </button>
                  <button type="button" role="menuitem" className="user-popover-link" onClick={() => {
                    setUserMenuOpen(false);
                    onSignOut();
                  }}>
                    <LogOut size={13} /> {userName ? "Sign out to landing page" : "Back to landing page"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {demoActive && !graphOpen && (
          <div className="demo-banner" role="status">
            <span className="demo-banner-dot" aria-hidden="true" />
            <span className="demo-banner-text">
              <strong>Demo mode</strong> — a quick look at how Archeon works. Nothing you do here
              is kept.
            </span>
            <div className="demo-banner-actions">
              <button
                type="button"
                className="demo-banner-button"
                onClick={() => setExitDemoPrompt(true)}
              >
                Start my own workspace
              </button>
              <button
                type="button"
                className="demo-banner-exit"
                onClick={onExitDemo}
              >
                Exit demo
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button type="button" className="icon-button" onClick={() => setError(null)} aria-label="Dismiss error"><X size={15} /></button>
          </div>
        )}

        <input
          type="file"
          accept=".md,.markdown,text/markdown"
          className="sr-only-import-input"
          aria-label="Import a Markdown file as a new page"
          onChange={handleImportFileChange}
          ref={(element) => {
            if (importFileInputOpen && element) {
              setImportFileInputOpen(false);
              element.click();
            }
          }}
        />

        {(markdownImport.busy || markdownImport.message) && (
          <div className="import-banner" role="status" aria-live="polite">
            {markdownImport.busy
              ? <LoaderCircle size={15} className="spin" aria-hidden="true" />
              : markdownImport.message?.startsWith("Exported")
                ? <FileDown size={15} aria-hidden="true" />
                : <FileUp size={15} aria-hidden="true" />}
            <span>{markdownImport.busy ? "Importing Markdown…" : markdownImport.message}</span>
            {!markdownImport.busy && (
              <button type="button" className="icon-button" onClick={dismissImportFeedback} aria-label="Dismiss import message"><X size={15} /></button>
            )}
          </div>
        )}

        {graphOpen ? (
          <KnowledgeGraph pages={livePages} onOpenPage={openPage} onPositionChange={saveGraphPosition} activeId={activeId} theme={theme} />
        ) : !activePage ? (
          <main className="no-page-state">
            <div className="welcome-panel">
              <div className="welcome-copy">
                <div className="welcome-kicker"><Sparkles size={13} /> YOUR SPACE TO THINK</div>
                <h1>{greetingForTime(new Date().getHours())}{profile.displayName ? `, ${profile.displayName}` : ""}.</h1>
                <p>A little room for everything on your mind.</p>
              </div>
              <div className="welcome-illustration" aria-hidden="true">
                <div className="orbit orbit-one" />
                <div className="orbit orbit-two" />
                <div className="orbit-core"><span /></div>
                <span className="orbit-spark spark-one">✳</span>
                <span className="orbit-spark spark-two">✳</span>
              </div>
            </div>
            <section className="home-cards" aria-label="Workspace overview">
              <div className="home-card tasks-card">
                <div className="card-icon task-card-icon"><Check size={15} /></div>
                <div className="card-copy">
                  <span className="card-label">ON YOUR LIST</span>
                  <span className="card-value">{openTasks} {openTasks === 1 ? "small thing" : "small things"}</span>
                </div>
                <span className="card-decoration">↗</span>
              </div>
              <div className="home-card pages-card">
                <div className="card-icon pages-card-icon"><FileText size={15} /></div>
                <div className="card-copy">
                  <span className="card-label">YOUR COLLECTION</span>
                  <span className="card-value">{livePages.length} {livePages.length === 1 ? "page" : "pages"} so far</span>
                </div>
                <button type="button" className="card-decoration card-add" onClick={() => void createPage()} aria-label="Create a page"><Plus size={15} /></button>
              </div>
              <button type="button" className="home-card links-card" onClick={() => { setGraphOpen(true); setMobileSidebarOpen(false); }}>
                <div className="card-icon links-card-icon"><GitFork size={15} /></div>
                <div className="card-copy">
                  <span className="card-label">THREADS CONNECTED</span>
                  <span className="card-value">{totalLinks} {totalLinks === 1 ? "link" : "links"}</span>
                </div>
                <span className="card-decoration">↗</span>
              </button>
            </section>
            {livePages.length === 0 ? (
              <section className="home-empty" aria-label="Get started">
                <h1 className="empty-heading">Start with one page.</h1>
                <p className="empty-copy">Everything in Archeon begins as a single thought. Pick a shape for it.</p>
                <div className="home-templates">
                  {homeTemplates.map((template) => (
                    <button type="button" key={template.id} className="home-template" onClick={() => void createPage(template.id)}>
                      <span className="home-template-icon"><TemplateIcon icon={template.meta.icon} size={16} /></span>
                      <span className="home-template-copy">
                        <strong>{template.meta.title}</strong>
                        <span>{template.meta.description}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <section className="recent-section home-recents" aria-label="Recently edited">
                <div className="recent-heading"><span>PICK UP A THREAD</span><span className="recent-heading-line" /></div>
                <div className="recent-list">
                  {homeRecentPages.map((page) => (
                    <button type="button" key={page.id} className="recent-page" onClick={() => openPage(page.id)}>
                      <span className="recent-page-icon"><FileText size={15} /></span>
                      <span className="recent-page-name">{page.title || "Untitled"}</span>
                      <span className="recent-page-meta">{relativeTime(page.updatedAt)}</span>
                      <ArrowLeft size={14} className="recent-arrow" />
                    </button>
                  ))}
                </div>
                <div className="home-new-row">
                  <span className="home-new-label">Start something new</span>
                  {homeTemplates.slice(1).map((template) => (
                    <button type="button" key={template.id} className="home-new-chip" onClick={() => void createPage(template.id)}>
                      <TemplateIcon icon={template.meta.icon} size={13} />
                      <span>{template.meta.title}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </main>
        ) : (
          <main
            className="editor-area"
            data-page-width={activePage.layout?.width ?? preferences.pageWidth}
            data-typography={activePage.layout?.typography ?? preferences.typography}
          >
            <div className="editor-inner">
              {activePage.cover && (
                <div className={`page-cover cover-${activePage.cover}`} role="img" aria-label="Page cover" />
              )}

              <div className="document-header">
                <div className="document-icon"><FileText size={21} strokeWidth={1.5} /></div>
                <button
                  type="button"
                  className="page-icon-button"
                  aria-label={activePage.icon ? `Change page icon (${activePage.icon})` : "Add a page icon"}
                  title={activePage.icon ? "Change page icon" : "Add a page icon"}
                  aria-haspopup="dialog"
                  aria-expanded={iconPickerOpen}
                  onClick={(event) => {
                    event.stopPropagation();
                    setIconPickerOpen((open) => !open);
                  }}
                >
                  {activePage.icon || "＋"}
                </button>
                {iconPickerOpen && (
                  <div className="page-menu-wrap" style={{ position: "relative" }}>
                    <IconPicker
                      currentIcon={activePage.icon}
                      onPick={(icon) => void setIcon(activePage, icon)}
                      onClose={() => setIconPickerOpen(false)}
                    />
                  </div>
                )}
                <button
                  type="button"
                  className="page-cover-button"
                  aria-label={activePage.cover ? "Change page cover" : "Add a page cover"}
                  title={activePage.cover ? "Change cover" : "Add cover"}
                  aria-haspopup="dialog"
                  aria-expanded={coverPickerOpen}
                  onClick={(event) => {
                    event.stopPropagation();
                    setCoverPickerOpen((open) => !open);
                  }}
                >
                  {activePage.cover
                    ? (PAGE_COVERS.find((cover) => cover.id === activePage.cover)?.label ?? "Change cover")
                    : "Add cover"}
                </button>
                {coverPickerOpen && (
                  <div className="page-menu-wrap" style={{ position: "relative" }}>
                    <CoverPicker
                      currentCover={activePage.cover}
                      onPick={(cover) => void setCover(activePage, cover)}
                      onClose={() => setCoverPickerOpen(false)}
                    />
                  </div>
                )}
                <input
                  className="document-title"
                  aria-label="Page title"
                  value={title}
                  placeholder="Untitled"
                  onChange={(event) => setTitle(event.target.value)}
                  onBlur={() => {
                    if (title !== activePage.title) void renamePage(activePage, title);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                  }}
                />
                <div className="document-actions">
                  <div className="page-menu-wrap">
                    <button type="button" className="icon-button doc-menu-button" aria-label="Page options" aria-expanded={pageMenuOpen} onClick={() => setPageMenuOpen((open) => !open)}>
                      <MoreHorizontal size={18} />
                    </button>
                    {pageMenuOpen && (
                      <div className="popover page-popover page-organization-popover">
                        <form
                          className="page-organization-form"
                          onSubmit={(event) => {
                            event.preventDefault();
                            const values = new FormData(event.currentTarget);
                            void savePageOrganization(
                              activePage,
                              String(values.get("folder") ?? ""),
                              String(values.get("tags") ?? ""),
                              String(values.get("parent") ?? ""),
                            );
                          }}
                        >
                          <label>
                            <span>Folder</span>
                            <input name="folder" defaultValue={activePage.folder ?? ""} placeholder="Unfiled" />
                          </label>
                          <label>
                            <span>Tags</span>
                            <input name="tags" defaultValue={activePage.tags?.join(", ") ?? ""} placeholder="comma, separated" />
                          </label>
                          <label>
                            <span>Move inside</span>
                            <select name="parent" defaultValue={activePage.parentId ?? ""}>
                              <option value="">Top level</option>
                              {livePages
                                .filter((page) => page.id !== activePage.id && !activeDescendantIds.has(page.id))
                                .map((page) => <option key={page.id} value={page.id}>{page.title || "Untitled"}</option>)}
                            </select>
                          </label>
                          <button type="submit" className="organization-save">Save organization</button>
                        </form>
                        <div className="page-menu-caption">PAGE LAYOUT</div>
                        <div className="layout-controls">
                          <div className="layout-row" role="radiogroup" aria-label="Page width">
                            <span className="layout-row-label">Width</span>
                            <div className="layout-options">
                              {(["narrow", "normal", "wide"] as PageWidth[]).map((width) => (
                                <button
                                  key={width}
                                  type="button"
                                  role="radio"
                                  aria-checked={(activePage.layout?.width ?? preferences.pageWidth) === width}
                                  className={`layout-option ${(activePage.layout?.width ?? preferences.pageWidth) === width ? "layout-option-active" : ""}`}
                                  onClick={() => {
                                    void setLayoutOverride(activePage, {
                                      ...(activePage.layout ?? {}),
                                      width: (activePage.layout?.width ?? preferences.pageWidth) === width ? undefined : width,
                                    });
                                  }}
                                >
                                  {PAGE_WIDTH_LABELS[width]}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="layout-row" role="radiogroup" aria-label="Typography">
                            <span className="layout-row-label">Text</span>
                            <div className="layout-options">
                              {(["compact", "comfortable", "spacious"] as Typography[]).map((option) => (
                                <button
                                  key={option}
                                  type="button"
                                  role="radio"
                                  aria-checked={(activePage.layout?.typography ?? preferences.typography) === option}
                                  className={`layout-option ${(activePage.layout?.typography ?? preferences.typography) === option ? "layout-option-active" : ""}`}
                                  onClick={() => {
                                    void setLayoutOverride(activePage, {
                                      ...(activePage.layout ?? {}),
                                      typography: (activePage.layout?.typography ?? preferences.typography) === option ? undefined : option,
                                    });
                                  }}
                                >
                                  {TYPOGRAPHY_LABELS[option]}
                                </button>
                              ))}
                            </div>
                          </div>
                          <p className="layout-hint">Defaults come from your workspace preferences.</p>
                        </div>
                        <div className="page-menu-actions">
                          <button type="button" className="popover-action" onClick={() => void exportMarkdownPage()}><FileDown size={14} /> Export Markdown</button>
                          <button type="button" className="popover-action" onClick={() => void toggleFavorite(activePage)}><Star size={14} fill={activePage.favorite ? "currentColor" : "none"} /> {activePage.favorite ? "Remove favorite" : "Add to favorites"}</button>
                          <button type="button" className="popover-action" onClick={() => void duplicatePage(activePage)}><Copy size={14} /> Duplicate page</button>
                          {activePage.archivedAt ? (
                            <button type="button" className="popover-action" onClick={() => void restorePage(activePage)}><Archive size={14} /> Restore page</button>
                          ) : (
                            <button type="button" className="popover-action" onClick={() => void archivePage(activePage)}><Archive size={14} /> Archive page</button>
                          )}
                          <button type="button" className="popover-danger" onClick={() => void deletePage(activePage)}><Trash2 size={14} /> Delete page</button>
                        </div>
                      </div>
                    )}
                  </div>
                  <span className="document-action-divider" />
                  <span className="document-private"><span /> Private</span>
                </div>
              </div>

              <div className="editor-toolbar" role="toolbar" aria-label="Text formatting">
                <div className="toolbar-group">
                  <button
                    type="button"
                    className={`toolbar-button ${editor?.isActive("paragraph") ? "toolbar-button-active" : ""}`}
                    onClick={() => editor?.chain().focus().setParagraph().run()}
                    aria-label="Paragraph"
                    title="Paragraph"
                  >¶</button>
                  <button
                    type="button"
                    className={`toolbar-button heading-toolbar ${editor?.isActive("heading", { level: 1 }) ? "toolbar-button-active" : ""}`}
                    onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
                    aria-label="Large heading"
                    title="Large heading"
                  >H1</button>
                  <button
                    type="button"
                    className={`toolbar-button heading-toolbar ${editor?.isActive("heading", { level: 2 }) ? "toolbar-button-active" : ""}`}
                    onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                    aria-label="Small heading"
                    title="Small heading"
                  >H2</button>
                  <button type="button" className={`toolbar-button heading-toolbar ${editor?.isActive("heading", { level: 3 }) ? "toolbar-button-active" : ""}`} onClick={() => insertBlock("heading3")} aria-label="Smallest heading" title="Heading 3">H3</button>
                  <span className="toolbar-divider" />
                  <button type="button" className={`toolbar-button ${editor?.isActive("underline") ? "toolbar-button-active" : ""}`} onClick={() => editor?.chain().focus().toggleUnderline().run()} aria-label="Underline" title="Underline"><UnderlineIcon size={14} /></button>
                  <button type="button" className={`toolbar-button ${editor?.isActive("highlight") ? "toolbar-button-active" : ""}`} onClick={() => editor?.chain().focus().toggleHighlight().run()} aria-label="Highlight" title="Highlight"><Highlighter size={14} /></button>
                  <button
                    type="button"
                    className={`toolbar-button checklist-toolbar ${editor?.isActive("taskList") ? "toolbar-button-active" : ""}`}
                    onClick={() => editor?.chain().focus().toggleTaskList().run()}
                    aria-label="Checklist"
                    title="Checklist"
                  ><span className="mini-checkbox" /><span className="mini-lines" /></button>
                  <button type="button" className="toolbar-button" onClick={() => insertBlock("bullet")} aria-label="Bulleted list" title="Bulleted list"><List size={15} /></button>
                  <button type="button" className="toolbar-button" onClick={() => insertBlock("ordered")} aria-label="Numbered list" title="Numbered list"><ListOrdered size={15} /></button>
                  <button type="button" className="toolbar-button" onClick={() => insertBlock("quote")} aria-label="Quote" title="Quote"><Quote size={14} /></button>
                  <button type="button" className={`toolbar-button ${editor?.isActive("details") ? "toolbar-button-active" : ""}`} onClick={() => insertBlock("toggle")} aria-label="Toggle list" title="Toggle list"><ChevronRight size={15} className="toolbar-toggle-icon" /></button>
                  <button type="button" className="toolbar-button" onClick={() => insertBlock("image")} aria-label="Insert an image" title="Insert an image"><ImageIcon size={14} /></button>
                  <button type="button" className="toolbar-button" onClick={() => insertBlock("toc")} aria-label="Insert table of contents" title="Table of contents"><ListTree size={14} /></button>
                  <button type="button" className="toolbar-button" onClick={() => insertBlock("code")} aria-label="Code block" title="Code block"><code>{`{ }`}</code></button>
                  <button type="button" className="toolbar-button" onClick={() => insertBlock("divider")} aria-label="Divider" title="Divider"><Minus size={15} /></button>
                  <button type="button" className="toolbar-button" onClick={() => insertBlock("table")} aria-label="Insert table" title="Insert table"><Table2 size={14} /></button>
                  <button type="button" className="toolbar-button" onClick={() => insertBlock("date")} aria-label="Insert date or task due date" title="Insert date or task due date"><CalendarDays size={14} /></button>
                  <span className="toolbar-divider" />
                  <button type="button" className="toolbar-button" onClick={() => editor && moveCurrentBlock(editor.view, -1)} aria-label="Move block up" title="Move block up" disabled={!editor || editor.state.selection.$from.index(0) === 0}><ArrowUp size={14} /></button>
                  <button type="button" className="toolbar-button" onClick={() => editor && moveCurrentBlock(editor.view, 1)} aria-label="Move block down" title="Move block down" disabled={!editor || editor.state.selection.$from.index(0) >= (editor.state.doc.childCount - 1)}><ArrowDown size={14} /></button>
                  <button type="button" className="toolbar-button" onClick={() => editor && deleteCurrentBlock(editor.view)} aria-label="Delete current block" title="Delete current block"><Trash2 size={13} /></button>
                </div>
                <div className="toolbar-link-wrap">
                  <button
                    type="button"
                    className={`toolbar-button link-toolbar ${linkMenuOpen ? "toolbar-button-active" : ""}`}
                    onClick={() => setLinkMenuOpen((open) => !open)}
                    aria-label="Link to another page"
                    title="Link to a page"
                  ><Link2 size={14} /><span>Link a page</span><ChevronDown size={12} /></button>
                  {linkMenuOpen && (
                    <div className="popover link-popover">
                      <div className="popover-heading">LINK TO A PAGE</div>
                      {linkPickerPages.length === 0 ? (
                        <p className="popover-empty">Create another page to link it here.</p>
                      ) : (
                        linkPickerPages.map((page) => (
                          <button key={page.id} type="button" className="link-option" onClick={() => {
                            const full = pages.find((item) => item.id === page.id);
                            if (full) addPageLink(full);
                          }}>
                            {page.archived ? <Archive size={14} /> : <FileText size={14} />}
                            <span>{page.title || "Untitled"}</span>
                            {page.archived && <span className="backlink-tag">Archived</span>}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div
                className="editor-surface"
                onClickCapture={(event) => {
                  if (linkPicker && editor && event.target !== event.currentTarget) {
                    // Clicks inside the picker itself (option buttons, Esc button) select or
                    // close deliberately; don't race them by unmounting the picker first.
                    if (!(event.target instanceof Element && event.target.closest(".page-link-picker"))) {
                      closeLinkPicker(editor.view);
                    }
                  }
                  const target = event.target;
                  if (!(target instanceof HTMLElement)) return;
                  const anchor = target.closest<HTMLAnchorElement>('a[href^="page://"]');
                  if (anchor) {
                    event.preventDefault();
                    const id = anchor.getAttribute("href")?.slice("page://".length);
                    if (id && pages.some((page) => page.id === id)) openPage(id);
                    else setError("That page no longer exists — the link is broken.");
                    return;
                  }
                  const wikiAnchor = target.closest<HTMLAnchorElement>('a[href^="wiki://"]');
                  if (wikiAnchor) {
                    event.preventDefault();
                    const name = decodeURIComponent(wikiAnchor.getAttribute("href")?.slice("wiki://".length) ?? "");
                    setError(name ? `No page named “${name}” exists yet — create it, then re-link from the editor.` : "This link has no target yet.");
                  }
                }}
              >
                {editor ? (
                  <EditorContent editor={editor} />
                ) : (
                  <div className="editor-placeholder">Loading editor…</div>
                )}
                <TableControls editor={editor} />
                {linkPicker && (
                  <PageLinkPicker
                    query={linkPicker.query}
                    activeIndex={linkPicker.index}
                    pages={linkPickerPages}
                    onActiveIndexChange={(index) => setLinkPicker((current) => current && { ...current, index })}
                    onSelect={insertPickedLink}
                    onClose={() => editor && closeLinkPicker(editor.view)}
                  />
                )}
                {slashMenuOpen && (
                  <SlashMenu
                    query={slashQuery}
                    activeIndex={slashIndex}
                    linkTargetCount={livePages.filter((page) => page.id !== activePage?.id).length}
                    onActiveIndexChange={setSlashIndex}
                    onSelect={insertBlock}
                  />
                )}
                {blockMenu && (
                  <div
                    className="block-menu"
                    role="menu"
                    aria-label="Block actions"
                    style={{ top: blockMenu.top, left: blockMenu.left }}
                    data-block-menu
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        if (editor) moveCurrentBlock(editor.view, -1);
                        setBlockMenu(null);
                      }}
                    ><ArrowUp size={13} /> Move up</button>
                    <button
                      type="button"
                      role="menuitem"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        if (editor) moveCurrentBlock(editor.view, 1);
                        setBlockMenu(null);
                      }}
                    ><ArrowDown size={13} /> Move down</button>
                    <button
                      type="button"
                      role="menuitem"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        if (editor) duplicateCurrentBlock(editor.view);
                        setBlockMenu(null);
                      }}
                    ><Copy size={13} /> Duplicate</button>
                    <button
                      type="button"
                      role="menuitem"
                      className="block-menu-danger"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        if (editor) deleteCurrentBlock(editor.view);
                        setBlockMenu(null);
                      }}
                    ><Trash2 size={13} /> Delete</button>
                  </div>
                )}
              </div>

              {activePage.collection && (
                <CollectionView
                  collection={activePage.collection}
                  onChange={(next) => void updateCollection(next)}
                />
              )}

              <section className="backlinks-section" aria-label="Backlinks">
                <div className="backlinks-heading"><span>LINKED FROM</span><span className="recent-heading-line" /></div>
                {backlinks.length ? (
                  <div className="backlinks-list">
                    {backlinks.map((page) => (
                      <button
                        type="button"
                        key={page.id}
                        className={`backlink-item ${page.archivedAt ? "backlink-archived" : ""}`}
                        onClick={() => openPage(page.id)}
                        title={page.archivedAt ? "This page is archived" : undefined}
                      >
                        <Link2 size={13} />
                        <span>{page.title || "Untitled"}</span>
                        {page.archivedAt && <span className="backlink-tag">Archived</span>}
                        <ChevronRight size={13} />
                      </button>
                    ))}
                  </div>
                ) : <p className="backlinks-empty">No pages link here yet.</p>}
              </section>

              {recentPages.length > 0 && (
                <section className="recent-section">
                  <div className="recent-heading"><span>PICK UP A THREAD</span><span className="recent-heading-line" /></div>
                  <div className="recent-list">
                    {recentPages.map((page) => (
                      <button type="button" key={page.id} className="recent-page" onClick={() => openPage(page.id)}>
                        <span className="recent-page-icon"><FileText size={15} /></span>
                        <span className="recent-page-name">{page.title || "Untitled"}</span>
                        <ArrowLeft size={14} className="recent-arrow" />
                      </button>
                    ))}
                    <button type="button" className="recent-page recent-create" onClick={() => void createPage()}>
                      <span className="recent-page-icon recent-plus-icon"><Plus size={15} /></span>
                      <span className="recent-page-name">Start a new thought</span>
                      <span className="recent-create-hint">Blank page</span>
                    </button>
                  </div>
                </section>
              )}

              <footer className="document-footer">
                <span>Just you and your ideas.</span>
                <span><span className="local-dot" /> Saved on this device</span>
              </footer>
            </div>
          </main>
        )}
      </section>
      {quickSwitcherOpen && (
        <QuickSwitcher
          pages={livePages}
          onOpenPage={openPage}
          onClose={() => setQuickSwitcherOpen(false)}
        />
      )}
      {commandPanelOpen && (
        <CommandPanel
          commands={commandList}
          onOpenShortcuts={() => {
            setCommandPanelOpen(false);
            setShortcutHelpOpen(true);
          }}
          onClose={() => setCommandPanelOpen(false)}
        />
      )}
      {shortcutHelpOpen && <ShortcutHelpDialog onClose={() => setShortcutHelpOpen(false)} />}
      {settingsOpen && (
        <SettingsDialog
          profile={profile}
          onChangeProfile={(next) => {
            setProfile(next);
            saveProfile(next);
          }}
          themeMode={themeMode}
          onChangeThemeMode={onChangeThemeMode}
          userName={userName}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {exitDemoPrompt && (
        <OnboardingDialog
          onChoose={(choice) => {
            setExitDemoPrompt(false);
            void exitDemoToWorkspace(choice);
          }}
          onClose={() => setExitDemoPrompt(false)}
        />
      )}
    </div>
  );
}

export default App;
