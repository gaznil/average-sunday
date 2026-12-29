// The carol dance, to be looked at: every step and the flip in 8 moments, from the front and the side, by evening light.
// Also measures how far a standing foot moves. Run: node tools/carol-look.mjs [steps, e.g. 0,3,flip]
import { mkdir, writeFile } from "node:fs/promises";
import { read, run } from "./browser.mjs";

const EIGHT = [0.15, 0.5, 1.0, 1.5, 2.4, 3.1, 4.6, 6.5];
const ROWS = [
  ...["knees up", "lunge", "one arm up", "forearms rolling", "V and down", "clapping, turning"].map((name, i) => ({ id: String(i), name, beats: EIGHT.map((b) => i * 8 + b) })),
  { id: "flip", name: "flip", beats: [25, 27.6, 28.2, 28.55, 28.85, 29.2, 29.6, 30.6] },
];
const wanted = process.argv[2]?.split(",");
const carol = async (page) => (await read(page)).features.christmas.carol;
const hold = async (page, beat) => {
  await page.evaluate((b) => { window.__CAROL_BEAT__ = b; }, beat);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
};

await run(async (page) => {
  await mkdir("captures/carol", { recursive: true });
  // Their open stop: room for the flip and for a camera.
  await page.waitForFunction(() => { const c = window.__SUNDAY__.features.christmas.carol; return c.stop === "Corner shops" && c.state === "singing"; }, null, { timeout: 90000 });
  await hold(page, 0);
  // Somebody has to look at them, or nothing is worked out.
  const look = async (side, far, height, aim) => {
    const { front: [x, y, z, yaw] } = (await carol(page)).dance;
    const to = yaw + side;
    await page.evaluate(([eye, target]) => window.__SUNDAY__.spotAt([eye, target, 36]),
      [[x + Math.sin(to) * far, y + height, z + Math.cos(to) * far], [x, y + aim, z]]);
  };
  await look(0, 6, 1.6, 1);
  await page.waitForFunction(() => window.__SUNDAY__.features.christmas.carol.dance.weight > 0.99, null, { timeout: 30000 });

  // One whole round of the six steps and a flip, played through, for the feet.
  await page.evaluate(() => new Promise((done) => {
    let beat = 0;
    const tick = () => {
      beat += 0.08;
      window.__CAROL_BEAT__ = beat;
      if (beat < 96) requestAnimationFrame(tick);
      else done();
    };
    requestAnimationFrame(tick);
  }));
  const { dance } = await carol(page);
  console.log(`The dance takes ${dance.ms} ms of a picture for all five.`);
  console.log(`Feet: a standing foot moves at most ${(dance.slip * 100).toFixed(1)} cm and is at most ${(dance.sink * 100).toFixed(1)} cm off the ground. Flips: ${dance.flips}. Room for one here: ${dance.room}.`);
  console.log(`Per dancer: ${dance.slips.join(", ")} cm at beats ${dance.slipAt.join(", ")}.`);

  const shot = async () => (await page.screenshot({ type: "jpeg", quality: 92, clip: { x: 660, y: 90, width: 600, height: 900 } })).toString("base64");
  for (const view of [{ name: "front", side: -0.55, far: 5.2 }, { name: "side", side: 1.25, far: 5.0 }]) {
    const rows = [];
    for (const row of ROWS.filter((r) => !wanted || wanted.includes(r.id))) {
      await look(view.side, view.far, 2.1, 0.95);
      // The flip is decided one beat before its run-up.
      await hold(page, row.id === "flip" ? 23.5 : row.beats[0]);
      const frames = [];
      for (const beat of row.beats) {
        await hold(page, beat);
        await page.waitForTimeout(60);
        frames.push(await shot());
      }
      rows.push({ name: row.name, frames });
    }
    const sheet = await page.evaluate(async (rows) => {
      const w = 300, h = 450, canvas = document.createElement("canvas");
      canvas.width = w * 8; canvas.height = h * rows.length;
      const g = canvas.getContext("2d");
      for (let y = 0; y < rows.length; y++) {
        for (let x = 0; x < 8; x++) {
          const img = new Image();
          img.src = "data:image/jpeg;base64," + rows[y].frames[x];
          await img.decode();
          g.drawImage(img, x * w, y * h, w, h);
        }
        g.font = "700 22px sans-serif"; g.fillStyle = "#ffecba";
        g.fillText(rows[y].name, 8, y * h + 26);
      }
      return canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
    }, rows);
    await writeFile(`captures/carol/${view.name}.jpg`, Buffer.from(sheet, "base64"));
  }
  console.log("Sheets: captures/carol/front.jpg, captures/carol/side.jpg");
}, { festival: "christmas", time: "evening" });
