// The songs: they repeat without a joint, the carol band offers and plays each, and there is music while driving.
// Run: node tools/music-check.mjs   (needs public/assets/music; pictures in captures/music/)
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { read, run } from "./browser.mjs";

const SIZES = [[1366, 768], [844, 390], [390, 844]];

await run(async (page) => {
  await mkdir("captures/music", { recursive: true });
  // ---- Every loop: what follows the end is what follows the start, and no click where it turns round.
  const joints = await page.evaluate(async () => {
    const songs = await (await fetch("/assets/music/songs.json")).json();
    const audio = new OfflineAudioContext(2, 1, 48000), out = [];
    for (const song of songs) {
      const file = await (await fetch("/assets/music/" + song.file)).arrayBuffer(), bytes = file.byteLength;
      const buffer = await audio.decodeAudioData(file), x = buffer.getChannelData(0), rate = buffer.sampleRate;
      const a = Math.round(song.loopStart * rate), b = Math.round((song.loopStart + song.loopLength) * rate), near = Math.round(0.02 * rate);
      let same = 0, p = 0, q = 0;
      for (let i = -near; i < near; i++) { same += x[a + i] * x[b + i]; p += x[a + i] ** 2; q += x[b + i] ** 2; }
      const steps = [];
      for (let i = a + 1; i < b; i += 7) steps.push(Math.abs(x[i] - x[i - 1]));
      steps.sort((m, n) => m - n);
      out.push({ title: song.title, bytes, seconds: song.loopLength, fits: b <= buffer.length, same: same / Math.sqrt(p * q + 1e-12),
        jump: Math.abs(x[a] - x[b - 1]), usual: steps[Math.floor(steps.length * 0.99)] });
    }
    return out;
  });
  for (const j of joints) {
    console.log(`${j.title}: ${j.seconds.toFixed(2)} s, ${(j.bytes / 1024).toFixed(0)} KB, across the joint ${(j.same * 100).toFixed(0)}% alike, `
      + `step there ${j.jump.toFixed(4)} (99 of 100 steps in the song are below ${j.usual.toFixed(4)})`);
    assert(j.fits && j.bytes <= 1024 * 1024, "too large, or the loop runs past the file");
    assert(j.same > 0.9 && j.jump <= j.usual * 1.5, "the joint can be heard");
  }

  // ---- The band: walk up, E, every song, drums, stop.
  const carol = async () => (await read(page)).features.christmas.carol;
  const walkUp = () => page.evaluate(() => {
    const s = window.__SUNDAY__, [x, , z] = s.features.christmas.carol.position;
    for (let a = 0; a < 6.3; a += 0.4) if (s.place(x + Math.sin(a) * 3, z + Math.cos(a) * 3)) return true;
    return false;
  });
  const open = async () => {
    assert(await walkUp(), "no room to stand by the band");
    await page.locator("#offers [data-offer=carol]").waitFor({ state: "visible", timeout: 8000 });
    await page.keyboard.press("e");
    await page.locator("#carol-menu [data-song]").first().waitFor({ state: "visible", timeout: 8000 });
  };
  await open();
  assert.equal(await page.locator("#carol-menu [data-song]").count(), joints.length);
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(500);
    const bad = await page.evaluate(() => [...document.querySelectorAll("#carol-menu button")].map((b) => ({ t: b.textContent, r: b.getBoundingClientRect() }))
      .filter(({ r }) => r.height < 43.5 || r.width < 43.5 || r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map((b) => b.t));
    assert.deepEqual(bad, [], `${w}x${h}: small or off the screen`);
    await page.screenshot({ path: `captures/music/menu-${w}x${h}.png` });
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.keyboard.press("Escape");
  // The carols; the melam, slower, comes after them.
  for (let n = 1; n < joints.length; n++) {
    await open();
    await page.keyboard.press(String(n));
    await page.waitForFunction((title) => window.__SUNDAY__.features.christmas.carol.sound.songTitle === title, joints[n - 1].title, { timeout: 8000 });
  }
  await page.waitForTimeout(400);
  const first = (await carol()).sound.beat, at = Date.now();
  await page.waitForTimeout(2000);
  const rate = ((await carol()).sound.beat - first) / ((Date.now() - at) / 60000);
  console.log(`Beat clock of the last song: ${rate.toFixed(0)} a minute.`);
  assert(rate > 125 && rate < 160, "the beat does not run with the song");
  await page.waitForFunction(() => window.__SUNDAY__.features.christmas.carol.dance.weight > 0.99, null, { timeout: 15000 });
  await open();
  // The sixth is the chenda melam.
  await page.keyboard.press("6");
  await page.waitForFunction(() => window.__SUNDAY__.features.christmas.carol.melam, null, { timeout: 8000 });
  await open();
  await page.keyboard.press("0");
  assert.equal((await carol()).sound.mode, "stopped");

  // ---- Driving: it starts by itself, N, Shift+N, and it ends on getting off.
  const music = async () => (await read(page)).features.music;
  const heard = (ok) => page.waitForFunction(ok, null, { timeout: 8000 });
  assert.equal((await music()).playing, false);
  await page.evaluate(() => {
    const s = window.__SUNDAY__, { x, z } = s.game.ride.scooters[0];
    for (let a = 0; a < 6.3; a += 0.3) if (s.place(x + Math.sin(a) * 1.4, z + Math.cos(a) * 1.4)) return;
  });
  await page.waitForTimeout(400);
  await page.keyboard.press("e");
  await heard(() => window.__SUNDAY__.features.music.playing);
  await page.waitForTimeout(1200);
  const riding = await music();
  console.log(`Riding: ${JSON.stringify(riding)}`);
  assert(riding.gain > 0.1, "nothing is heard");
  await page.keyboard.press("n");
  await heard(() => !window.__SUNDAY__.features.music.playing);
  await page.keyboard.press("n");
  await heard(() => window.__SUNDAY__.features.music.playing);
  await page.keyboard.press("Shift+N");
  await heard(() => window.__SUNDAY__.features.music.playing);
  assert.notEqual((await music()).song, riding.song);
  await page.keyboard.press("e");
  await heard(() => !window.__SUNDAY__.features.music.playing && !window.__SUNDAY__.features.music.driving);
  console.log("Music check passed. Pictures: captures/music/");
}, { festival: "christmas", time: "evening", carsongs: "all" });

// The note in the top row of a phone, only while driving.
await run(async (page) => {
  await page.setViewportSize({ width: 844, height: 390 });
  assert.equal(await page.locator("#car-music").isVisible(), false);
  await page.evaluate(() => {
    const s = window.__SUNDAY__, { x, z } = s.game.ride.scooters[0];
    for (let a = 0; a < 6.3; a += 0.3) if (s.place(x + Math.sin(a) * 1.4, z + Math.cos(a) * 1.4)) return;
  });
  await page.waitForTimeout(500);
  await page.keyboard.press("e");
  await page.locator("#car-music").waitFor({ state: "visible", timeout: 8000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: "captures/music/phone-driving.png" });
}, { festival: "christmas", touch: "1", carsongs: "all" });
