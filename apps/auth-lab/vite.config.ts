import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The lesson pages. scripts/dev.ts starts this together with the demo servers,
// and the pages reach the step runner through /lab.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3107,
    strictPort: true,
    proxy: { "/lab": "http://127.0.0.1:4100" },
  },
});
