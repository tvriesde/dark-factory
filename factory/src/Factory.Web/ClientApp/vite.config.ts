import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: { outDir: "../wwwroot", emptyOutDir: true },
  server: {
    proxy: {
      "/api": "http://localhost:5080",
      "/hubs": { target: "http://localhost:5080", ws: true },
      "/preview": "http://localhost:5080",
      "/auth": "http://localhost:5080",
    },
  },
});
