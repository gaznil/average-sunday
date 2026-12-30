// Every song's dance at four moments, side by side in one sheet, and how far a standing foot moves in each.
// Run: node tools/carol-look.mjs [rows, e.g. thullal,melam] [end]   ("end" shows the last pose instead of four moments)
import { mkdir, writeFile } from "node:fs/promises";
import { read, run } from "./browser.mjs";

const ROWS = [
  ["Christmas ratri", "christmas-ratri.m4a", [1.5, 9.4, 17.6, 25.5]],
  ["Thullal", "thullal.m4a", [1.55, 9.5, 19.0, 33.5]],
  ["Pathukke", "pathukke.m4a", [1.0, 10.0, 18.6, 26.4]],
  ["Nakshatram", "nakshatram.m4a", [2.0, 10.5, 17.5, 26.3]],
  ["Aaghosham", "aaghosham.m4a", [1.5, 9.0, 20.5, 28.3]],
  ["Chenda melam", "melam", [3.0, 11.7, 17.0, 32.0]],
];
const wanted = process.argv[2]?.split(",").filter((w) => w !== "all");
const ending = process.argv[3] === "end";
const carol = async (page) => (await read(page)).features.christmas.carol;
const hold = async (page, beat) => {
  await page.evaluate((b) => { window.__CAROL_BEAT__ = b; }, beat);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
};
const danced = (page) => page.waitForFunction(() => window.__SUNDAY__.features.christmas.carol.dance.weight > 0.99, null, { timeout: 30000 });

await run(async (page) => {
  await mkdir("captures/carol", { recursive: true });
  // Their open stop: room for the whole band and a camera.
  await page.waitForFunction(() => { const c = window.__SUNDAY__.features.christmas.carol; return c.stop === "Corner shops" && c.state === "singing"; }, null, { timeout: 90000 });
  await hold(page, 0);
  await danced(page);
  // The camera stays where it is: before the band's middle, a little to one side.
  const { position: [x, y, z], yaw } = await carol(page);
  const to = yaw - 0.3;
  await page.evaluate(([eye, target]) => window.__SUNDAY__.spotAt([eye, target, 36]), [[x + Math.sin(to) * 7, y + 1.7, z + Math.cos(to) * 7], [x, y + 1.0, z]]);

  const rows = [];
  for (const [name, dance, beats] of ROWS.filter((r) => !wanted?.length || wanted.includes(r[1].split(/[-.]/)[0]))) {
    await page.evaluate(([d, e]) => { window.__CAROL_DANCE__ = d; window.__CAROL_END__ = e ? 1 : undefined; }, [dance, ending]);
    await hold(page, 0);
    await page.waitForTimeout(900);
    await danced(page);
    // Played through, for the feet.
    await page.evaluate(() => new Promise((done) => {
      // From just after the song's start, while they are still stepping in.
      let beat = 1.5;
      const tick = () => {
        beat += 0.12;
        window.__CAROL_BEAT__ = beat;
        if (beat < 42) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    }));
    const { dance: d } = await carol(page);
    console.log(`${name}: a standing foot so far moves at most ${(d.slip * 100).toFixed(1)} cm, at most ${(d.sink * 100).toFixed(1)} cm off the ground; ${d.ms} ms a picture.`);
    if (d.slip > 0.03) console.log(`  per dancer ${d.slips.join(", ")} cm at beats ${d.slipAt.join(", ")}`);
    const frames = [];
    for (const beat of beats) {
      await hold(page, beat);
      await page.waitForTimeout(60);
      frames.push((await page.screenshot({ type: "jpeg", quality: 90, clip: { x: 510, y: 220, width: 1000, height: 660 } })).toString("base64"));
    }
    rows.push({ name, frames });
  }
  const sheet = await page.evaluate(async (rows) => {
    const w = 460, h = 304, canvas = document.createElement("canvas");
    canvas.width = w * 4; canvas.height = h * rows.length;
    const g = canvas.getContext("2d");
    for (let y = 0; y < rows.length; y++) {
      for (let x = 0; x < 4; x++) {
        const img = new Image();
        img.src = "data:image/jpeg;base64," + rows[y].frames[x];
        await img.decode();
        g.drawImage(img, x * w, y * h, w, h);
      }
      g.fillStyle = "#000"; g.fillRect(0, y * h, 190, 28);
      g.font = "700 20px sans-serif"; g.fillStyle = "#ffecba";
      g.fillText(rows[y].name, 8, y * h + 21);
    }
    return canvas.toDataURL("image/jpeg", 0.86).split(",")[1];
  }, rows);
  const file = `captures/carol/dances${ending ? "-end" : ""}.jpg`;
  await writeFile(file, Buffer.from(sheet, "base64"));
  console.log(`Sheet: ${file}`);
}, { festival: "christmas", time: "evening" });
