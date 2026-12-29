import { defineConfig } from "vite";

export default defineConfig({
  // Lets the built page be served from any folder.
  base: "./",
  server: { host: "127.0.0.1" },
  build: { target: "es2022" },
});
