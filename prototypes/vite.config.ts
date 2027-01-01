import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const rootDirectory = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: rootDirectory,
  base: "./",
  publicDir: resolve(rootDirectory, "public"),
  plugins: [react()],
  build: {
    outDir: resolve(rootDirectory, "dist"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        workbench: resolve(rootDirectory, "index.html"),
        mainActivity: resolve(rootDirectory, "activities/MainActivity.html")
      }
    }
  },
  server: {
    host: "127.0.0.1"
  }
});
