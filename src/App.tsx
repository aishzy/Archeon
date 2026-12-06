import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  Command,
  FilePlus2,
  FileText,
  GitFork,
  Home,
  Link2,
  LoaderCircle,
  Menu,
  MoreHorizontal,
  Moon,
  PanelLeftClose,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { EditorContent, useEditor } from "@tiptap/react";
import Document from "@tiptap/extension-document";
import Heading from "@tiptap/extension-heading";
import Link from "@tiptap/extension-link";
import Paragraph from "@tiptap/extension-paragraph";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import Text from "@tiptap/extension-text";
import { database, starterPages, type Page } from "./database";
import KnowledgeGraph from "./KnowledgeGraph";

type Theme = "light" | "dark";

function getPreferredTheme(): Theme {
  const savedTheme = window.localStorage.getItem("archeon-theme");
  if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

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

function countOpenTasks(html: string) {
  const document = new DOMParser().parseFromString(html, "text/html");
  return document.querySelectorAll('ul[data-type="taskList"] li[data-checked="false"]').length;
}

function App() {
  const [pages, setPages] = useState<Page[]>([]);
  const [theme, setTheme] = useState<Theme>(getPreferredTheme);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [graphOpen, setGraphOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [linkMenuOpen, setLinkMenuOpen] = useState(false);
  const [pageMenuOpen, setPageMenuOpen] = useState(false);
  const [title, setTitle] = useState("");
  const activeIdRef = useRef<string | null>(null);
  const pendingRef = useRef<{ id: string; html: string } | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  activeIdRef.current = activeId;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "dark" ? "#070b12" : "#f7f9fc",
    );
    window.localStorage.setItem("archeon-theme", theme);
  }, [theme]);

  const persistPending = useCallback(async () => {
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    const links = extractPageLinks(pending.html);
    const updatedAt = Date.now();
    try {
      await database.pages.update(pending.id, {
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
    } catch (reason) {
      pendingRef.current = pending;
      setSaving(false);
      setError(reason instanceof Error ? `Couldn't save this page: ${reason.message}` : "Couldn't save this page.");
    }
  }, []);

  const editor = useEditor({
    extensions: [
      Document,
      Paragraph,
      Text,
      Heading.configure({ levels: [1, 2, 3] }),
      TaskList,
      TaskItem.configure({ nested: false }),
      Link.configure({
        openOnClick: false,
        autolink: false,
        protocols: [{ scheme: "page", optionalSlashes: true }],
      }),
    ],
    content: "",
    editorProps: {
      attributes: {
        "aria-label": "Page content",
        class: "tiptap-content",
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
        const storedPages = await database.transaction("rw", database.pages, async () => {
          const current = await database.pages.orderBy("order").toArray();
          if (current.length === 0) {
            await database.pages.bulkAdd(starterPages);
            return starterPages;
          }
          return current;
        });
        if (!cancelled) {
          setPages(storedPages);
          setActiveId(storedPages[0]?.id ?? null);
          setError(null);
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
  }, []);

  const activePage = pages.find((page) => page.id === activeId) ?? null;

  useEffect(() => {
    if (!activePage || !editor) return;
    setTitle(activePage.title);
    if (editor.getHTML() !== activePage.content) {
      editor.commands.setContent(activePage.content, { emitUpdate: false });
    }
    setPageMenuOpen(false);
    setLinkMenuOpen(false);
  }, [activePage?.id, editor]);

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
      void persistPending().then(() => {
        setActiveId(id);
        setGraphOpen(false);
        setMobileSidebarOpen(false);
      });
    },
    [persistPending],
  );

  const createPage = async () => {
    const now = Date.now();
    const page: Page = {
      id: crypto.randomUUID(),
      title: "Untitled",
      content: "<p></p>",
      links: [],
      order: pages.length ? Math.max(...pages.map((item) => item.order)) + 1 : 0,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await persistPending();
      await database.pages.add(page);
      setPages((current) => [...current, page].sort((a, b) => a.order - b.order));
      setActiveId(page.id);
      setGraphOpen(false);
      setMobileSidebarOpen(false);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't create a page: ${reason.message}` : "Couldn't create a page.");
    }
  };

  const renamePage = async (value: string) => {
    setTitle(value);
    if (!activePage) return;
    setPages((current) =>
      current.map((page) => (page.id === activePage.id ? { ...page, title: value } : page)),
    );
    try {
      await database.pages.update(activePage.id, { title: value, updatedAt: Date.now() });
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't rename this page: ${reason.message}` : "Couldn't rename this page.");
    }
  };

  const deletePage = async (page: Page) => {
    if (!window.confirm(`Delete “${page.title || "Untitled"}”? This can't be undone.`)) return;
    try {
      await persistPending();
      await database.pages.delete(page.id);
      const remaining = pages
        .filter((item) => item.id !== page.id)
        .map((item) => ({ ...item, links: item.links.filter((id) => id !== page.id) }));
      await database.transaction("rw", database.pages, async () => {
        await Promise.all(
          remaining.map((item) => database.pages.update(item.id, { links: item.links })),
        );
      });
      setPages(remaining);
      if (activeId === page.id) {
        setActiveId(remaining[0]?.id ?? null);
        setGraphOpen(false);
      }
      setPageMenuOpen(false);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't delete this page: ${reason.message}` : "Couldn't delete this page.");
    }
  };

  const movePage = async (page: Page, direction: -1 | 1) => {
    const ordered = [...pages].sort((a, b) => a.order - b.order);
    const index = ordered.findIndex((item) => item.id === page.id);
    const destination = index + direction;
    if (index < 0 || destination < 0 || destination >= ordered.length) return;
    [ordered[index], ordered[destination]] = [ordered[destination], ordered[index]];
    const next = ordered.map((item, position) => ({ ...item, order: position }));
    try {
      await database.transaction("rw", database.pages, async () => {
        await Promise.all(next.map((item) => database.pages.update(item.id, { order: item.order })));
      });
      setPages(next);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't reorder pages: ${reason.message}` : "Couldn't reorder pages.");
    }
  };

  const saveGraphPosition = useCallback(async (id: string, graphPosition: { x: number; y: number }) => {
    try {
      await database.pages.update(id, { graphPosition });
      setPages((current) => current.map((page) => page.id === id ? { ...page, graphPosition } : page));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error
        ? `Couldn't save this page's graph position: ${reason.message}`
        : "Couldn't save this page's graph position.");
    }
  }, []);

  const savePageOrganization = async (page: Page, folderValue: string, tagsValue: string) => {
    const folder = folderValue.trim();
    const tags = [...new Set(tagsValue.split(",").map((tag) => tag.trim()).filter(Boolean))];
    try {
      await database.pages.update(page.id, {
        folder: folder || undefined,
        tags: tags.length ? tags : undefined,
      });
      setPages((current) => current.map((item) => item.id === page.id
        ? { ...item, folder: folder || undefined, tags: tags.length ? tags : undefined }
        : item));
      setPageMenuOpen(false);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? `Couldn't save page organization: ${reason.message}` : "Couldn't save page organization.");
    }
  };

  const navigateHome = () => {
    setGraphOpen(false);
    const homePage = pages.find((page) => page.id === "home") ?? pages[0];
    if (homePage) openPage(homePage.id);
    else void createPage();
  };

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

  const visiblePages = pages.filter((page) =>
    (page.title || "Untitled").toLowerCase().includes(search.toLowerCase()),
  );
  const recentPages = [...pages]
    .filter((page) => page.id !== activePage?.id && page.id !== "home")
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 3);
  const openTasks = useMemo(() => {
    if (!activePage) return 0;
    return countOpenTasks(activePage.content);
  }, [activePage]);

  if (loading) {
    return (
      <div className="loading-screen" role="status">
        <span className="brand-mark"><span /></span>
        <span>Opening your workspace</span>
      </div>
    );
  }

  return (
    <div className={`app-shell ${!sidebarOpen ? "sidebar-collapsed" : ""}`}>
      {mobileSidebarOpen && (
        <button
          type="button"
          className="mobile-backdrop"
          aria-label="Close page menu"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}
      <aside className={`sidebar ${mobileSidebarOpen ? "mobile-open" : ""}`}>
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
            title="Collapse sidebar"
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
            className={`nav-item ${!graphOpen && activeId === "home" ? "nav-item-active" : ""}`}
            onClick={navigateHome}
          >
            <Home size={15} strokeWidth={1.8} />
            <span>Home</span>
            <span className="shortcut"><Command size={11} /> 1</span>
          </button>
          <button
            type="button"
            className={`nav-item ${graphOpen ? "nav-item-active" : ""}`}
            onClick={() => { void persistPending().then(() => { setGraphOpen(true); setMobileSidebarOpen(false); }); }}
          >
            <GitFork size={15} strokeWidth={1.8} />
            <span>Graph view</span>
            <span className="nav-trailing">{pages.length}</span>
          </button>
        </div>

        <div className="pages-section">
          <div className="section-heading">
            <span>YOUR PAGES</span>
            <button type="button" className="icon-button add-page-icon" onClick={() => void createPage()} aria-label="Create a new page" title="New page">
              <Plus size={15} />
            </button>
          </div>
          <label className="search-field">
            <Search size={14} />
            <input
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
          <nav className="page-list" aria-label="Your pages">
            {visiblePages.length === 0 ? (
              <p className="no-results">{search ? "No matching pages" : "No pages yet"}</p>
            ) : (
              visiblePages.map((page) => {
                const index = pages.findIndex((item) => item.id === page.id);
                return (
                  <div className="page-row-wrap" key={page.id}>
                    <button
                      type="button"
                      className={`nav-item page-nav-item ${!graphOpen && activeId === page.id ? "nav-item-active" : ""}`}
                      onClick={() => { setGraphOpen(false); openPage(page.id); }}
                    >
                      <FileText size={14} strokeWidth={1.7} />
                      <span className="page-nav-title">{page.title || "Untitled"}</span>
                    </button>
                    <div className="page-reorder">
                      <button type="button" aria-label={`Move ${page.title || "Untitled"} up`} title="Move up" disabled={index === 0} onClick={() => void movePage(page, -1)}><ArrowUp size={12} /></button>
                      <button type="button" aria-label={`Move ${page.title || "Untitled"} down`} title="Move down" disabled={index === pages.length - 1} onClick={() => void movePage(page, 1)}><ArrowDown size={12} /></button>
                    </div>
                  </div>
                );
              })
            )}
          </nav>
          <button type="button" className="new-page-link" onClick={() => void createPage()}>
            <FilePlus2 size={14} />
            <span>New page</span>
            <span className="plus-shortcut">+</span>
          </button>
        </div>

        <div className="sidebar-footer">
          <span className="local-dot" />
          <span>Private on this device</span>
          <MoreHorizontal size={15} className="footer-more" />
        </div>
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
            <span className="breadcrumb-workspace">My workspace</span>
            <span className="breadcrumb-slash">/</span>
            {graphOpen ? (
              <span className="breadcrumb-current">Graph view</span>
            ) : (
              <span className="breadcrumb-current">{activePage?.title || "Untitled"}</span>
            )}
          </div>
          <div className="topbar-right">
            <div className={`save-status ${saving ? "save-status-saving" : ""}`} role="status">
              {saving ? <LoaderCircle size={13} className="spin" /> : <Check size={13} />}
              <span>{saving ? "Saving" : "Saved"}</span>
            </div>
            <span className="topbar-divider" />
            <button
              type="button"
              className="icon-button theme-toggle"
              aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
              aria-pressed={theme === "dark"}
              title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
              onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            <div className="avatar" aria-label="Personal workspace">A</div>
          </div>
        </header>

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button type="button" className="icon-button" onClick={() => setError(null)} aria-label="Dismiss error"><X size={15} /></button>
          </div>
        )}

        {graphOpen ? (
          <KnowledgeGraph pages={pages} onOpenPage={openPage} onPositionChange={saveGraphPosition} activeId={activeId} />
        ) : !activePage ? (
          <main className="no-page-state">
            <div className="empty-icon"><FileText size={21} /></div>
            <h1>No pages yet</h1>
            <p>Create a page to start collecting your thoughts.</p>
            <button type="button" className="primary-button" onClick={() => void createPage()}><Plus size={15} /> Create a page</button>
          </main>
        ) : (
          <main className="editor-area">
            <div className="editor-inner">
              {activePage.id === "home" && (
                <section className="welcome-panel">
                  <div className="welcome-copy">
                    <div className="welcome-kicker"><Sparkles size={13} /> YOUR SPACE TO THINK</div>
                    <h1>{greetingForTime(new Date().getHours())}.</h1>
                    <p>A little room for everything on your mind.</p>
                  </div>
                  <div className="welcome-illustration" aria-hidden="true">
                    <div className="orbit orbit-one" />
                    <div className="orbit orbit-two" />
                    <div className="orbit-core"><span /></div>
                    <span className="orbit-spark spark-one">✳</span>
                    <span className="orbit-spark spark-two">✳</span>
                  </div>
                </section>
              )}

              {activePage.id === "home" && (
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
                      <span className="card-value">{pages.length} {pages.length === 1 ? "page" : "pages"} so far</span>
                    </div>
                    <button type="button" className="card-decoration card-add" onClick={() => void createPage()} aria-label="Create a page"><Plus size={15} /></button>
                  </div>
                </section>
              )}

              <div className="document-header">
                <div className="document-icon">{activePage.id === "home" ? <span>⌂</span> : <FileText size={21} strokeWidth={1.5} />}</div>
                <input
                  className="document-title"
                  aria-label="Page title"
                  value={title}
                  placeholder="Untitled"
                  onChange={(event) => setTitle(event.target.value)}
                  onBlur={() => {
                    if (title !== activePage.title) void renamePage(title);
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
                          <button type="submit" className="organization-save">Save organization</button>
                        </form>
                        <button type="button" className="popover-danger" onClick={() => void deletePage(activePage)}><Trash2 size={14} /> Delete page</button>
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
                  <span className="toolbar-divider" />
                  <button
                    type="button"
                    className={`toolbar-button checklist-toolbar ${editor?.isActive("taskList") ? "toolbar-button-active" : ""}`}
                    onClick={() => editor?.chain().focus().toggleTaskList().run()}
                    aria-label="Checklist"
                    title="Checklist"
                  ><span className="mini-checkbox" /><span className="mini-lines" /></button>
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
                      {pages.filter((page) => page.id !== activePage.id).length === 0 ? (
                        <p className="popover-empty">Create another page to link it here.</p>
                      ) : (
                        pages.filter((page) => page.id !== activePage.id).map((page) => (
                          <button key={page.id} type="button" className="link-option" onClick={() => addPageLink(page)}>
                            <FileText size={14} /><span>{page.title || "Untitled"}</span>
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
                  const target = event.target;
                  if (!(target instanceof HTMLElement)) return;
                  const anchor = target.closest<HTMLAnchorElement>('a[href^="page://"]');
                  if (!anchor) return;
                  event.preventDefault();
                  const id = anchor.getAttribute("href")?.slice("page://".length);
                  if (id && pages.some((page) => page.id === id)) openPage(id);
                }}
              >
                {editor ? (
                  <EditorContent editor={editor} />
                ) : (
                  <div className="editor-placeholder">Loading editor…</div>
                )}
              </div>

              {activePage.id === "home" && (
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
    </div>
  );
}

export default App;
