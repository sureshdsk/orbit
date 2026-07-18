import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

// The Cloudflare plugin reads wrangler.jsonc: it runs the Worker (and Durable
// Objects) in Vite's dev server and bundles the built SPA as static assets.
export default defineConfig({
  plugins: [react(), cloudflare()],
});
