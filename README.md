# Archeon

Archeon is a personal, local-first workspace for connected notes. It opens on a
landing page that explains what the app does and where your data lives; from
there you can enter the workspace without an account, or create a local
sign-in for this browser. Create pages from templates, organize them into a
nested sidebar, edit structured content, link notes together, and explore
those connections in Graph View. Your workspace stays in this browser; no
cloud service is needed.

The workspace ships with a small set of sample pages and a sample course
catalog — subjects like Computer Organization & Architecture, Discrete
Structures, Machine Learning, Python Programming, Operating Systems, Basics
of Software Engineering, Database Systems, and Computer Networks — each with
nested sub-pages, cross-links, and checklists so the sidebar, backlinks, and
Graph View are populated on first run. These are only added once; your own
pages and edits are never overwritten, and you can delete or archive any
sample page you don't want.

The editor supports paragraphs, headings, lists, checklists, quotes,
callouts, code blocks, dividers, tables, inline dates, and internal page
links. Use `/` in an empty paragraph to open the block menu — type to filter
it, navigate with the arrow keys, and press `Enter` (or `Tab`) to insert.
Callouts come in info, note, and warning styles; click their icon to cycle
the style. Use the toolbar to move or delete the current block, the `⠿`
handle beside a block for its actions menu (move, duplicate, delete), or
press `Ctrl/⌘+Shift+↑/↓` to reorder, `Ctrl/⌘+Shift+Backspace` to delete,
and `Ctrl/⌘+Shift+D` to duplicate the current block. Edits save
automatically to IndexedDB and appear in Graph View a moment later. New
sub-pages are automatically linked back to their parent ("Part of …" line),
so the hierarchy shows up in backlinks and the graph immediately.
Page options include favorites, duplication, archive, folders, tags, and
nesting; backlinks appear below each page's content.

## Page links and backlinks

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

## Page organization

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

Graph View uses a Canvas renderer with D3-force for a live, force-directed
layout. Drag points to arrange the map, drag the background to pan, scroll or
pinch to zoom, and select a point to open its page. Filter by folder or tag,
control the optional node reveal, or reset the view. Folder and comma-separated
tags are editable from each page's options. Dragged point positions are saved
with their pages.
Use the theme button in the top bar to choose a **Light**, **Dark**, or
**System** theme. Light is a bright writing canvas with a midnight sidebar;
dark is a near-black mode. Both use electric-blue and cyan highlights inspired
by luminous flowing lines, and the choice is remembered in this browser.

## Customization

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

## Templates and collections

The sidebar's "New page or template" picker offers seven starting points:
blank page, notes, journal, task list, meeting notes, simple tracker, and
dashboard. Each has its own icon; the tracker additionally creates a small
structured collection.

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

Property types in this prototype are title, text, select, checkbox, and
date; the tracker template ships title + select + text. This is a simple
structured collection — it is not a spreadsheet, database, finance manager,
or calendar.

## Markdown import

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
imports it as a separate new page instead. Relative links like
`[spec](specs/spec.md)` have no file system to resolve against, so they
import as visible plain text.

## Markdown export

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

## Landing page and local accounts

The app starts at a dark, sleek landing page with a glossy iridescent
curved-band background, a full-screen hero, a realistic product showcase
(sidebar, rich-text editor with linked references, and a knowledge graph),
three core features, a 01-02-03 how-it-works guide, and a final call to
action. Sections reveal softly on scroll and all motion respects
`prefers-reduced-motion`. "Explore Archeon" enters the workspace immediately —
no account is needed at any point.

The sign up / sign in page is fully working but intentionally local: the
account (name, email, and a hashed password) is stored only in this browser's
localStorage. Signing in restores your name on the workspace avatar, and the
avatar's menu offers sign-out. Because there is no server, an account never
syncs data or devices; it is a convenience layer, not a cloud identity.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- For native desktop builds: the Rust toolchain (via [rustup](https://rustup.rs))
  plus each platform's Tauri prerequisites — on Linux, `webkit2gtk4.1-devel`,
  `libappindicator-gtk3-devel`, `librsvg2-devel`, `openssl-devel`, and a C
  compiler; on Windows and macOS, no extra system packages.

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

Archeon ships as a native desktop app via [Tauri 2](https://v2.tauri.app/): the
same web build runs in the OS webview, so it stays tiny (~4 MB installers) and
all notes still live locally in IndexedDB inside the app's own storage — no
server, no account, fully offline.

Build installers on the platform you are on:

```bash
npm run tauri:build         # default bundles for the current OS
npm run tauri:build:linux   # .deb, .rpm, and AppImage
npm run tauri:build:windows # .exe (NSIS) and .msi
```

- **Linux** — produces `Archeon_0.1.0_amd64.deb`, `Archeon-0.1.0-1.x86_64.rpm`,
  and a portable `Archeon_0.1.0_amd64.AppImage` in
  `src-tauri/target/release/bundle/`.
- **Windows** — run `npm run tauri:build:windows` on Windows (or via CI) to
  produce an NSIS `.exe` installer and an `.msi`.
- **macOS** — run `npm run tauri:build` on a Mac (or via CI) to produce a
  `.dmg`/`.app` bundle.
- **Flatpak** — a `--bundles flatpak` target is available once you set a
  Flatpak build environment; Flathub distribution additionally needs a
  submission manifest and review.
- **Mobile** — the same Tauri 2 project can target iOS/Android with `tauri
  ios init` / `tauri android init`, if desired later.

For development with native hot-reload: `npm run tauri:dev`.

Cross-platform releases (Windows `.exe` from Linux, macOS `.dmg` without a
Mac) are best built in CI — e.g. GitHub Actions with `windows-latest`,
`macos-latest`, and `ubuntu-latest` runners running `npm run tauri:build`.
macOS distribution beyond personal use needs Apple code signing/notarization,
and Windows installers can be code-signed to avoid SmartScreen warnings;
neither is required for local or unsigned distribution.

### CI release workflow

A ready-made workflow lives at [.github/workflows/release.yml](.github/workflows/release.yml).
It builds Linux, Windows, and macOS (Apple Silicon + Intel) installers and
attaches them to a GitHub release. Two ways to trigger it:

```bash
git tag v0.1.0 && git push origin v0.1.0   # tag push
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

Pages, HTML-serialized editor content, hierarchy, and links are stored in the
browser with IndexedDB. Local sign-in accounts live in localStorage and never
leave the device. Images and file attachments are not included in this
prototype; neither are cloud sync, multi-user collaboration, or full spreadsheet
and calendar features. Clearing this site's browser data also clears its
workspace and local account.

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

## Credits

The landing page background is adapted from a photo by Veli Batuhan Aytac on
Unsplash, used under the Unsplash License.
