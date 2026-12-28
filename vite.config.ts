import { existsSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";

// Builders work in .worktrees/<name>; downloaded assets live only in the main folder.
const publicDir = existsSync("public/assets/sound") ? "public" : "../../public";

export default defineConfig({
  publicDir,
  server: { fs: { allow: [".", "../.."] } },
  build: { target: "esnext" },
  // The makers of the sounds and textures are named in the game itself: the Credits link opens this file.
  plugins: [{ name: "credits", generateBundle() { this.emitFile({ type: "asset", fileName: "credits.txt", source: readFileSync("CREDITS.md", "utf8") }); } }],
});
