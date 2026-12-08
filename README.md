# Archeon

**Archeon** is a local-first knowledge workspace for connected notes — the
structure of Notion with the connected thinking of Obsidian, in one tiny
offline-ready app. Built for the **YTL AI Labs / ILMUcode Hackathon
(December 2026)** with [ILMUcode](https://ilmucode.com).

- **Live URL:** <https://archeon-weave.vercel.app> *(judges: use this)*
- **GitHub repo:** <https://github.com/aishzy/Archeon> (public, full commit
  history — all substantive code written during build week, 1–8 Dec)
- **Feedback:** https://docs.google.com/document/d/14Npqv6wkcy3Zsp5tJ6te03tKLWZywvwVR7kz9U4Qv1g/edit?usp=sharing
- **Desktop installers:** [GitHub Releases](https://github.com/aishzy/Archeon/releases)
  (Windows `.exe`, macOS `.dmg`, Linux `.deb` / `.rpm` / `.AppImage`)

## The idea

Your notes deserve better than scattered files and a cloud app you can't use
without an account. Archeon runs entirely on your device: the editor, graph,
search, and storage all work offline with zero sign-up. When you *want* your
workspace on your other devices, sign in with just an email — the same
account then works everywhere, and the same local database transparently
becomes a synced one. No passwords, no forms, no lock-in.

## Features

- **Local-first & offline-ready** — everything runs in an embedded database
  (IndexedDB via [Dexie](https://dexie.org)) on your device. No internet
  required to create, edit, search, or browse.
- **Connected notes** — `[[link]]` pages together; backlinks appear below
  every page, and the **Graph View** renders your whole workspace as an
  interactive force-directed map (drag nodes, pan, zoom, filter by folder or
  tag).
- **Rich editor** ([Tiptap](https://tiptap.dev)) — paragraphs, headings,
  lists, checklists, quotes, callouts, code blocks, tables, dividers, inline
  dates, and internal page links. Type `/` for the block menu, `[[` for the
  page picker. Block-level move/duplicate/delete with keyboard shortcuts.
- **Page organization** — nested pages, favorites, archive, tags, folders,
  emoji icons, cover bands, breadcrumbs, and a `Ctrl/⌘+K` quick switcher.
- **Templates & collections** — start from seven templates (blank, notes,
  journal, tasks, meeting notes, tracker, dashboard); the tracker creates a
  lightweight structured collection with table and board views, sorting, and
  filtering.
- **Markdown import/export** — turn `.md` files (with YAML frontmatter,
  wikilinks, and GFM tables) into editable pages, and export any page back to
  Obsidian-compatible Markdown.
- **Optional cloud sync** ([Dexie Cloud](https://dexie.org/cloud)) — sign in
  with an email and a one-time code when you want to sync across devices.
  Signing out keeps all your data local.
- **Local backup & restore** — download your whole workspace as a single JSON
  backup file and restore it on any device, no account needed.
- **Manual Google Drive sync** — paste a Google OAuth token to push/pull
  backups to your own Drive. Your token stays on your device.
- **Native desktop app** ([Tauri 2](https://v2.tauri.app)) — the same app as
  ~4 MB installers for Windows, macOS, and Linux; also runs in any modern
  browser.

## How your data is stored

Archeon uses **one local database for everything** (Dexie over IndexedDB):

- **Not signed in** — pages, editor content, hierarchy, links, and preferences
  live only on your device. Nothing is uploaded anywhere.
- **Signed in** — the *same* database transparently syncs through Dexie Cloud
  to your other devices. There is no separate "cloud copy" to manage; local
  and synced data are the same data.
- **Sign out** — your notes stay on the device; only sync stops.

Backups (`Settings → Backup`) export the full workspace to a JSON file you
can keep anywhere — a safety net that works entirely offline.

## Try it in 30 seconds

1. Open the live URL (or `npm run dev` below).2. Click **Get Started** / **Explore Archeon** — you're in the workspace, no
   account needed.
3. Create a page, type some text, type `[[` to link another page, then open
   **Graph View**.
4. Optional: click the avatar → **Settings** → sign in with an email to sync,
   or download a local backup.

## Requirements

- Node.js 20.19+ or 22.12+, npm
- For native desktop builds: the Rust toolchain (via [rustup](https://rustup.rs))
  plus each platform's Tauri prerequisites — on Linux,
  `webkit2gtk4.1-devel`, `libappindicator-gtk3-devel`, `librsvg2-devel`,
  `openssl-devel`, and a C compiler; on Windows and macOS, no extra system
  packages.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To create and preview a production build:

```bash
npm run build
npm run preview
```

## Desktop apps (Windows, macOS, Linux)

Archeon ships as a native desktop app via Tauri 2: the same web build runs
in the OS webview, so it stays tiny (~4 MB installers) and all notes still
live locally inside the app's own storage — no server, no account, fully
offline.

Installers are published on
[GitHub Releases](https://github.com/aishzy/Archeon/releases):
`Archeon_0.2.0_amd64.deb`, `Archeon-0.2.0-1.x86_64.rpm`,
`Archeon_0.2.0_amd64.AppImage` (Linux), an NSIS `.exe` (Windows),
and `.dmg` (macOS, Apple Silicon + Intel).

Build them yourself on the platform you are on:

```bash
npm run tauri:build         # default bundles for the current OS
npm run tauri:build:linux   # .deb, .rpm, and AppImage
npm run tauri:build:windows # .exe (NSIS) and .msi
```

For development with native hot-reload: `npm run tauri:dev`. A Flatpak
target (`--bundles flatpak`) is available once a Flatpak build environment
is set up, and the same Tauri 2 project can target iOS/Android with
`tauri ios init` / `tauri android init` later.

### CI release workflow

A ready-made workflow lives at [.github/workflows/release.yml](.github/workflows/release.yml).
It builds Linux, Windows, and macOS (Apple Silicon + Intel) installers and
attaches them to a GitHub release. Two ways to trigger it:

```bash
git tag v0.2.0 && git push origin v0.2.0   # tag push
# or: Actions tab → Release → Run workflow (manual)
```

The workflow creates the release as a **draft** — review it, then publish so
the landing page download links resolve.

### Cross-compiling Windows from Linux (optional)

The NSIS `.exe` can also be built directly on a Linux host with
[cargo-xwin](https://github.com/Jake-Shadle/xwin):

```bash
rustup target add x86_64-pc-windows-msvc
cargo install cargo-xwin
export CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_LINKER=lld-link
npx tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc --bundles nsis
```

On Fedora this needs `clang lld llvm` plus `mingw32-nsis` (for `makensis`
and its compression stubs). The `.msi` (WiX) format cannot be cross-built —
use CI or a Windows machine for it.

## In depth

### The workspace

The workspace ships with a small set of sample pages and a sample course
catalog — subjects like Computer Organization & Architecture, Discrete
Structures, Machine Learning, Python Programming, Operating Systems, Basics
of Software Engineering, Database Systems, and Computer Networks — each with
nested sub-pages, cross-links, and checklists so the sidebar, backlinks, and
Graph View are populated on first run. These are only added once; your own
pages and edits are never overwritten, and you can delete or archive any
sample page you don't want.

Edits save automatically to IndexedDB and appear in Graph View a moment
later. New sub-pages are automatically linked back to their parent ("Part
of …" line), so the hierarchy shows up in backlinks and the graph
immediately.

### Page links and backlinks

- **Insert a link** — type `[[` in the editor to open a searchable page
  picker (arrow keys to navigate, `Enter` or `Tab` to insert, `Esc` to
  cancel). The toolbar's "Link a page" button offers the same list. Links
  are stored by stable page id, so they never break on rename or move.
- **Backlinks** — every page shows a "LINKED FROM" section listing pages
  that link to it; archived pages are included with an "Archived" tag and
  still open on click.
- **Broken links** — if a link's target page was deleted, the link renders
  struck-through with a "This page no longer exists" tooltip, and clicking
  it shows a clear error instead of navigating.
- **Graph sync** — backlinks, the picker, and the Graph View all derive
  from the same `page.links` data, so edges appear and disappear as links
  are added or removed.

### Page organization

The sidebar is a full page manager. Every page row offers:

- **Create** — the sidebar `+` button, "New page or template", or the `+` on
  any row to create a page nested inside it.
- **Rename** — click a title, or use the row's `⋯` menu; internal links and
  backlinks update automatically.
- **Duplicate** — copies the page and its content into the same location.
- **Favorite** — starred pages appear in a Favorites section at the top.
- **Archive** — archived pages leave the sidebar and Graph View but stay
  restorable from the Archive view.
- **Move & reorder** — move a page inside any other page via the `⋯` menu, or
  reorder pages within their level with the row's arrow buttons.
- **Nesting** — pages nest arbitrarily deep; chevrons expand and collapse
  sections, and the collapsed state is remembered.
- **Icons** — add an emoji icon from the header `+` button or via page
  options; icons show in the sidebar, breadcrumbs, and quick switcher.

Navigation extras:

- **Breadcrumbs** above the editor show the full page path; every parent is
  clickable.
- **Quick switcher** — press `Ctrl/⌘+K` anywhere (or the `⌘K` button in the
  top bar) to search pages by title or content and open them with `Enter`.
- `Ctrl/⌘+1` jumps to Home. Sidebar search filters the page tree live.
- On narrow screens the sidebar becomes a slide-over with a backdrop; opening
  a page closes it automatically.

### Graph View

Graph View uses a Canvas renderer with D3-force for a live, force-directed
layout. Drag points to arrange the map, drag the background to pan, scroll or
pinch to zoom, and select a point to open its page. Filter by folder or tag,
control the optional node reveal, or reset the view. Folder and comma-separated
tags are editable from each page's options. Dragged point positions are saved
with their pages.

Use the theme button in the top bar to choose a **Light**, **Dark**, or
**System** theme. Light is a bright writing canvas with a midnight sidebar;
dark is a near-black mode. Both use electric-blue and cyan highlights, and the
choice is remembered on the device.

### Customization

- **Workspace preferences** — the "Customize sidebar and defaults" button at
  the bottom of the sidebar shows or hides the Favorites / Your pages
  sections, reorders them, and sets the default page width and typography
  for new pages. Saved to localStorage.
- **Page covers** — every page can add one of six calm cover bands (Aurora,
  Tide, Dusk, Mist, Ember, Graphite) from the "Add cover" button next to the
  title; covers persist with the page.
- **Per-page layout** — the page options menu (⋯) offers width and
  typography overrides that take precedence over workspace defaults;
  clicking the active value clears the override back to the default.
- **Page icons** remain available from the icon button next to each title.

### Collections

A collection is a lightweight table attached to a page (the same page keeps
its normal blocks). It supports:

- **Table and board views** — switch with the tabs above the collection;
  the choice, like everything else, persists after refresh.
- **Editing** — double-click a text cell (or a board card's title) to edit;
  select cells and status dropdowns change immediately. Add rows with "New
  row", delete a row or card with its trash button.
- **Sorting** — sort by any property, ascending or descending, cleared from
  the same menu.
- **Filtering** — filter by any property's contained text; the active filter
  shows as a removable chip.

Property types are title, text, select, checkbox, and date; the tracker
template ships title + select + text. This is a simple structured
collection — it is not a spreadsheet, database, finance manager, or calendar.

### Markdown import

Use **Import Markdown** (in the "New page or template" menu, or the command
panel) to turn a `.md` file into a new editable page. The filename becomes
the initial title unless the file's YAML frontmatter has a `title`.

Supported syntax: headings (levels beyond 3 import as the closest supported
level), paragraphs, bold/italic/strikethrough/inline code, bulleted and
numbered lists, `- [ ]` checklists, quotes, fenced code blocks, `---`
dividers, GFM tables, `[[wikilinks]]`, `[[Title|alias]]` links, regular
links, and `> [!info]` / `> [!note]` / `> [!warning]` callouts.

Frontmatter is preserved: `title` sets the page title, `icon` (an emoji)
sets the page icon, `tags` becomes page tags, and any other fields are kept
in a visible "Imported properties" callout so nothing is silently discarded.

Wikilinks resolve against existing page titles (case-insensitive). Links to
pages that don't exist prompt you to create them as empty placeholder pages
(say no and they stay as clearly-styled unresolved links). Importing a file
whose title matches an existing page asks before replacing anything — cancel
imports it as a separate new page instead.

### Markdown export

Use **Export Markdown** (in a page's options menu, or the command panel) to
download the current page as a `.md` file. The filename is derived from the
page title (unsafe characters removed, whitespace collapsed to hyphens).

Supported blocks convert to readable Markdown: headings, paragraphs, text
marks, lists, checklists, quotes, fenced code (with language), dividers,
GFM tables, and callouts (`> [!info]`, `> [!note]`, `> [!warning]`).

Internal links are exported in a documented format that matches the importer
and is Obsidian-compatible:

- `page://id` links become `[[Page Title]]`, or `[[Page Title|alias]]` when
  the link text differs from the target's title
- unresolved `wiki://` links stay as `[[Title]]`
- external links stay as `[text](url)`

Page properties are exported as quoted YAML frontmatter (`title`, `icon`,
`tags`, `folder`), and import back into the same properties.

**Limitations:** export covers the current page only — child pages, page
covers, collection data, graph positions, and sub-page nesting are not
included (a ZIP export isn't implemented). Blocks with no Markdown
equivalent are wrapped in `<!-- archeon: unsupported block -->` HTML
comments in the file rather than being dropped, and the completion message
lists when that happened.

### Cloud sync (optional)

Sync is entirely opt-in. From Settings (or the landing page), sign in with
just an email:

1. Archeon sends a one-time code to that email.
2. Enter the code — a new email creates the account on first sign-in; there
   is no separate sign-up, no password, and no profile form.
3. The workspace enters after the initial sync, so a returning user's pages
   are already there.

While signed in, the sync status shows in Settings and pages sync both ways
across devices. **Sign out** returns to the landing page and logs out of the
cloud — your notes remain on the device. Since there are no passwords, an
account is just an email that receives login codes.

Sync requires a connection, but the app itself never does: you can stay
signed out forever and everything keeps working locally.

### Backup and Drive sync

`Settings → Backup` offers three safety nets that need no account:

- **Local backup** — download the full workspace (all pages, hierarchy,
  links, and properties) as one JSON file.
- **Restore** — import a backup file on any device; existing pages are
  replaced by the backup's content.
- **Google Drive (manual)** — paste your own Google OAuth token to upload
  backups to your Drive, list them, and download one back. The token is used
  only in your browser for the requests you trigger and is never stored on
  any server.

### Landing page and accounts

The app starts at a dark, sleek landing page with a live graph demo, a
realistic product showcase, feature highlights, and the download section for
desktop installers. Sections reveal softly on scroll and all motion respects
`prefers-reduced-motion`. "Explore Archeon" enters the workspace immediately —
no account is needed at any point. "Sign in" opens the email + one-time-code
flow described above, for when you want sync.

## Keyboard shortcuts

Shortcuts use Cmd on macOS and Ctrl on Windows/Linux. Press `?` (or open the
account menu) to see the full list in-app; `Ctrl+Shift+P` opens the command
panel.

| Action | Shortcut |
| --- | --- |
| Find a page | Ctrl/⌘ K |
| Command panel | Ctrl/⌘ Shift P |
| New page | Ctrl/⌘ Alt N |
| Show or hide sidebar | Ctrl/⌘ \ |
| Go to home | Ctrl/⌘ 1 |
| Go back / forward | Alt ← / Alt → (or Ctrl/⌘ [ / ]) |
| Focus page search | / |
| Focus the editor | Ctrl/⌘ Enter |
| Keyboard shortcuts | ? |
| Open the slash menu | / (in the editor) |
| Link to a page | [[ (in the editor) |
| Text / Heading 1–3 | Ctrl/⌘ Shift 0 / 1 / 2 / 3 |
| Bulleted / numbered list / checklist | Ctrl/⌘ Shift 8 / 7 / 9 |
| Code block | Ctrl/⌘ Alt C |
| Move block up / down | Ctrl/⌘ Shift ↑ / ↓ |
| Duplicate block | Ctrl/⌘ Shift D |
| Delete block | Ctrl/⌘ Shift Backspace |
| Bold / italic / inline code | Ctrl/⌘ B / I / E |

## Scope and limitations

Pages, HTML-serialized editor content, hierarchy, and links are stored in
IndexedDB on the device. Cloud sync runs only while signed in. Images and
file attachments are not included in this prototype; neither are real-time
multi-user collaboration or full spreadsheet and calendar features. Clearing
the site's browser data also clears its workspace (use a backup file to keep
it).

## Credits and third-party components

Built with [ILMUcode](https://ilmucode.com) for the YTL AI Labs / ILMUcode
Hackathon, December 2026. Archeon's own code is original; it is built on the
following third-party components, credited per the hackathon Terms &
Conditions:

| Component | License | Used for |
| --- | --- | --- |
| [React](https://react.dev) 19 | MIT | UI framework |
| [Tiptap](https://tiptap.dev) 3 | MIT | Rich-text editor |
| [Dexie](https://dexie.org) 4 | Apache-2.0 | Local database (IndexedDB) |
| [Dexie Cloud addon](https://dexie.org/cloud) | Apache-2.0 | Optional sync service |
| [dexie-react-hooks](https://github.com/dexie/Dexie.js) | Apache-2.0 | Live queries for React |
| [d3-force](https://github.com/d3/d3-force) | ISC | Graph View physics layout |
| [lucide-react](https://lucide.dev) | ISC | Icons |
| [Tauri](https://v2.tauri.app) 2 | MIT / Apache-2.0 | Native desktop shell |
| [Vite](https://vite.dev) 6 | MIT | Build tool |
| [TypeScript](https://www.typescriptlang.org) 5.7 | Apache-2.0 | Language |
| [Tailwind CSS](https://tailwindcss.com) 4 | MIT | Utility CSS |

The landing page background is adapted from a photo by Veli Batuhan Aytac
on [Unsplash](https://unsplash.com), used under the Unsplash License.
