# Archeon

Archeon is a personal, local-first workspace for connected notes. Create and
edit pages, add checklists, link notes together, and explore those connections
in Graph View. Your workspace stays in this browser; no account or cloud
service is needed.

Graph View is an interactive React Flow canvas: drag nodes to arrange your map,
pan and zoom, use Fit View or the minimap, and select a page node to open it.
Node positions are saved locally with your pages.
Use the theme button in the top bar to switch between a bright writing canvas
with a midnight sidebar and a near-black dark mode. Both use electric-blue and
cyan highlights inspired by luminous flowing lines; the choice is remembered
in this browser.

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

Pages and their links are stored in the browser with IndexedDB. Clearing this
site's browser data also clears its workspace.
