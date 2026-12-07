import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The site's address for link previews, which need full URLs. Vercel sets
// VERCEL_PROJECT_PRODUCTION_URL at build time in every deployment, previews included: the shortest
// custom production domain, else the vercel.app one, without https://.
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = productionHost
  ? `https://${productionHost}`
  : "http://localhost:3105";

// Plain Vite: one static page, no server. `vite build` writes it to dist/.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "site-url",
      transformIndexHtml: (html) => html.replaceAll("%SITE_URL%", site),
    },
  ],
  server: { port: 3105 },
});
