import { assetVersion } from './tools/asset-version'
import { rapierWasm } from './tools/rapier-wasm'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

// Builders work in .worktrees/<name>; downloaded assets live only in the main folder.
const publicDir = existsSync("public/assets/sound") ? "public" : "../../public";

// Recordings made by others go online only once the owner says he may use them (docs/BLUEPRINT.md, D25):
// the public build keeps the songs marked "cleared": true, and no other file of that folder.
function onlyClearedSongs() {
  let out = "";
  return {
    name: "cleared-songs",
    configResolved(config: { root: string; build: { outDir: string } }) { out = resolve(config.root, config.build.outDir); },
    // Also after a build that broke off: the public folder is copied before the code is built.
    closeBundle() {
      const folder = join(out, "assets", "music");
      if (!existsSync(folder)) return;
      let songs: { file: string; cleared?: boolean }[] = [];
      try { songs = JSON.parse(readFileSync(join(folder, "songs.json"), "utf8")).filter((s: { cleared?: boolean }) => s.cleared === true); } catch { /* No list, no songs. */ }
      const keep = new Set(songs.map((s) => s.file));
      for (const name of readdirSync(folder)) if (!keep.has(name)) rmSync(join(folder, name), { recursive: true });
      writeFileSync(join(folder, "songs.json"), JSON.stringify(songs, null, 2));
    },
  };
}

const escape = (value: string) => value.replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]!));

function creditText(value: string) {
  return escape(value.replace(/`/g, "")).replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener">$1</a>');
}

function creditPage(markdown: string) {
  const sections = new Map<string, string[]>();
  let group: string[] | undefined;
  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith("## ")) {
      group = [];
      sections.set(line.slice(3), group);
    }
    if (!line.startsWith("|")) continue;
    const [asset, author, source, licence] = line.trim().slice(1, -1).split("|").map(field => field.trim());
    if (author === "Author" || /^-+$/.test(asset)) continue;
    if (!group || !asset || !author || !source || !licence) throw Error(`Incomplete credits row: ${line}`);
    group.push(`<li><h3>${creditText(asset)}</h3><p data-author>${creditText(author)}</p>
      <p class="credit-meta"><span data-source>${creditText(source)}</span><span data-licence>${creditText(licence)}</span></p></li>`);
  }
  return [...sections].filter(([, rows]) => rows.length)
    .map(([name, rows]) => `<section><h2>${escape(name)}</h2><ul>${rows.join("")}</ul></section>`).join("");
}

function credits(): Plugin {
  const file = "CREDITS.md";
  const page = "/credits-content.html";
  return {
    name: "credits",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split("?")[0];
        if (path !== page && path !== "/credits.txt") return next();
        const source = readFileSync(file, "utf8");
        res.setHeader("Content-Type", path === page ? "text/html; charset=utf-8" : "text/plain; charset=utf-8");
        res.end(path === page ? creditPage(source) : source);
      });
    },
    generateBundle() {
      this.addWatchFile(file);
      const source = readFileSync(file, "utf8");
      this.emitFile({ type: "asset", fileName: "credits.txt", source });
      this.emitFile({ type: "asset", fileName: page.slice(1), source: creditPage(source) });
    },
  };
}

export default defineConfig({
  publicDir,
  server: { fs: { allow: [".", "../.."] } },
  optimizeDeps: { exclude: ["@dimforge/rapier3d-compat"] },
  build: { target: "esnext" },
  plugins: [onlyClearedSongs(), rapierWasm(), assetVersion(publicDir), credits()],
});
