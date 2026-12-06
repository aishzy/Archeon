import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/@xyflow/")) return "xyflow";
          if (id.includes("/node_modules/@tiptap/")) return "tiptap";
          if (id.includes("/node_modules/prosemirror-")) return "prosemirror";
        },
      },
    },
  },
});
