import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Plain Vite: one static page, no server. `vite build` writes it to dist/.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 3105 },
});
