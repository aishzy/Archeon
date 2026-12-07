# Archeon

Archeon is a personal, local-first workspace for connected notes. It opens on a
landing page that explains what the app does and where your data lives; from
there you can enter the workspace without an account, or create a local
sign-in for this browser. Create pages from templates, organize them into a
nested sidebar, edit structured content, link notes together, and explore
those connections in Graph View. Your workspace stays in this browser; no
cloud service is needed.

The editor supports paragraphs, headings, lists, checklists, quotes, code
blocks, dividers, tables, inline dates, and internal page links. Use `/` in an
empty paragraph to open the block menu. Use the toolbar to move or delete the
current block, or press `Ctrl/⌘+Shift+↑/↓` to reorder it and
`Ctrl/⌘+Shift+Backspace` to delete it. Edits save automatically to IndexedDB.
Page options include favorites, duplication, archive, folders, tags, and
nesting; backlinks appear below each page's content.

Graph View uses a Canvas renderer with D3-force for a live, force-directed
layout. Drag points to arrange the map, drag the background to pan, scroll or
pinch to zoom, and select a point to open its page. Filter by folder or tag,
control the optional node reveal, or reset the view. Folder and comma-separated
tags are editable from each page's options. Dragged point positions are saved
with their pages.
Use the theme button in the top bar to switch between a bright writing canvas
with a midnight sidebar and a near-black dark mode. Both use electric-blue and
cyan highlights inspired by luminous flowing lines; the choice is remembered
in this browser.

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

Pages, HTML-serialized editor content, hierarchy, and links are stored in the
browser with IndexedDB. Local sign-in accounts live in localStorage and never
leave the device. Images and file attachments are not included in this
prototype; neither are cloud sync, multi-user collaboration, or full spreadsheet
and calendar features. Clearing this site's browser data also clears its
workspace and local account.

## Credits

The landing page background is adapted from a photo by Veli Batuhan Aytac on
Unsplash, used under the Unsplash License.
