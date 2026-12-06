import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const API_TARGET = process.env.VITE_API_TARGET || "http://localhost:3000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // JSON API
      "/api": { target: API_TARGET, changeOrigin: true },
      // Legacy dashboards (embedded while they are migrated to React).
      // Proxying keeps them same-origin with the React app.
      "^/(student|teacher)\\.html$": { target: API_TARGET, changeOrigin: true },
      // Live notifications: only available when the gateway from
      // "npm run dev:stack" is running; otherwise the client falls back to polling.
      "/realtime": { target: process.env.VITE_GATEWAY_TARGET || "http://localhost:8000", changeOrigin: true }
    }
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.js",
    css: false
  }
});
