import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Locally the proxy sends every path but /api here, so the dev server only ever serves the
// app. `vite build` writes dist/, which apps/server's bundle ships as its static files.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": "/src" },
  },
  server: { port: 4000, strictPort: true },
});
