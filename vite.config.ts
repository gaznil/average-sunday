import { existsSync } from "node:fs";
import { defineConfig } from "vite";

// Builders work in .worktrees/<name>; downloaded assets live only in the main folder.
const publicDir = existsSync("public/assets/sound") ? "public" : "../../public";

export default defineConfig({
  publicDir,
  server: { fs: { allow: [".", "../.."] } },
  build: { target: "esnext" },
});
