import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Plain Vite: the home page is React; the guides and quizzes in public/ are copied as they are.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 3106 },
});
