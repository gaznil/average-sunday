import { assetVersion } from './tools/asset-version'
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { defineConfig } from "vite";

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

export default defineConfig({
  publicDir,
  server: { fs: { allow: [".", "../.."] } },
  build: { target: "esnext" },
  // The makers of the sounds and textures are named in the game itself: the Credits link opens this file.
  plugins: [onlyClearedSongs(), assetVersion(publicDir), {
    name:'worktree-clips',
    configureServer(server){
      if(existsSync('build/phone-clips'))server.middlewares.use((req,_res,next)=>{
        if(req.url?.startsWith('/public/assets/phone/people/')&&req.url.includes('-rocketbox-anims-'))
          req.url='/build/phone-clips/'+req.url.split('/').pop()
        next()
      })
    },
    writeBundle(options){
      if(options.dir&&existsSync('build/phone-clips'))cpSync('build/phone-clips',join(options.dir,'assets/phone/people'),{recursive:true})
    }
  }, { name: "credits", generateBundle() { this.emitFile({ type: "asset", fileName: "credits.txt", source: readFileSync("CREDITS.md", "utf8") }); } }],
});
