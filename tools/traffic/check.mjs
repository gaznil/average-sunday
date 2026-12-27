// Lanes and driving without a browser: node tools/traffic/check.mjs
const { routes, at } = await import("../../src/world/traffic/routes.ts");
const { createDrive, SIZE } = await import("../../src/world/traffic/drive.ts");
const { surfaceAt } = await import("../../src/world/street/geo.ts");
const { createZebra } = await import("../../src/world/traffic/zebra.ts");
const { createRoutines, advance } = await import("../../src/people/routines.ts");
const { random } = await import("../../src/world/street/kit.ts");
const place = await import("../../src/world/street/placements.ts");

const failures = new Map();
const fail = (what) => failures.set(what, (failures.get(what) ?? 0) + 1);

// Everything parked, as rows of circles.
const parked = [];
const park = (name, p, length, half) => {
  for (let d = -length / 2 + half; d <= length / 2 - half + 0.01; d += half) parked.push({ name: `${name} ${p.x},${p.z}`, x: p.x + Math.sin(p.yaw) * d, z: p.z + Math.cos(p.yaw) * d, r: half });
};
park("bus", place.bus, 10.5, 1.25);
park("carrier", place.carrier, 3.75, 0.78);
park("auto", place.autorickshaw, 2.6, 0.65);
for (const p of place.autoStand) park("auto", p, 2.6, 0.65);
for (const p of place.cars) park("car", p, 3.9, 0.82);

for (const r of routes) {
  const wide = (r.from === "south" && r.to === "north") || (r.from === "north" && r.to === "south") ? 1.25 : 0.85;
  const p = { x: 0, z: 0 }, off = [];
  for (let s = 1; s < r.length - 1; s++) {
    at(r, s, p);
    const dx = r.x[s + 1] - r.x[s - 1], dz = r.z[s + 1] - r.z[s - 1], n = Math.hypot(dx, dz);
    if (Math.hypot(p.x, p.z) < 108) for (const k of [-wide, wide]) {
      const x = p.x + (dz / n) * k, z = p.z - (dx / n) * k, g = surfaceAt(x, z);
      if (g !== "asphalt") off.push(`${x.toFixed(0)},${z.toFixed(0)} ${k > 0 ? "left" : "right"} ${g}`);
    }
    for (const o of parked) if (Math.hypot(o.x - p.x, o.z - p.z) < o.r + wide + 0.15) fail(`${r.from}>${r.to} meets parked ${o.name}`);
  }
  if (off.length) fail(`${r.from}>${r.to} leaves the road at ${[...new Set(off)].slice(0, 6).join("; ")} (${off.length})`);
}

// Fifteen minutes each of several traffic patterns, with somebody walking across the ring road now and then.
// One pattern proves little: jams showed up in some and not in others.
const rows = [];
for (const seed of [5, 1, 9, 13, 17]) {
const rand = random(seed);
const zebra = createZebra();
const { all, step } = createDrive(["bus", "auto", "auto", "auto", "auto", "auto", "car", "car", "car", "car", "scooter", "scooter", "scooter", "scooter", "scooter", "carrier"], rand, zebra);
const people = createRoutines(), family = people.filter((p) => p.routine.crossing);
let struck = 0, longestAtKerb = 0;
const still = new Map();
let longest = 0, touches = 0, hits = 0, moved = 0, near = 0;
const dt = 1 / 30, walker = { x: 12, z: 0 }, seconds = 900;
for (let t = 0; t < seconds; t += dt) {
  const cycle = t % 40, on = cycle < 12; // stands at the kerb first
  walker.x = on ? 10.4 + Math.max(0, cycle - 1.5) * 1.4 : 999;
  walker.z = on ? 4 : 999;
  advance(people, dt, { x: 0, z: -400 }, zebra);
  step(dt, on ? [walker] : []);
  for (const p of family) {
    still.set(p, p.distance > 0 ? 0 : (still.get(p) ?? 0) + dt);
    longestAtKerb = Math.max(longestAtKerb, still.get(p));
    for (const a of all) if (a.v > 0.4 && a.spots.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < SIZE[a.kind].half + 0.25)) struck++;
  }
  for (const a of all) {
    longest = Math.max(longest, a.waited);
    moved += a.v * dt;
    if (Math.hypot(a.x, a.z) < 40) near += dt;
    if (![a.x, a.z, a.yaw, a.v].every(Number.isFinite)) fail("a vehicle has no place");
    if (on && a.v > 1 && a.spots.some((s) => Math.hypot(s.x - walker.x, s.z - walker.z) < SIZE[a.kind].half + 0.2)
      // Somebody who walks into the side of a passing vehicle was not run over.
      && (walker.x - a.x) * Math.sin(a.yaw) + (walker.z - a.z) * Math.cos(a.yaw) > SIZE[a.kind].length * 0.25) hits++;
    for (const b of all) if (b.id > a.id && a.spots.some((s) => b.spots.some((o) => Math.hypot(s.x - o.x, s.z - o.z) < SIZE[a.kind].half + SIZE[b.kind].half - 0.12))) touches++;
  }
}
rows.push({ seed, routes: routes.length, "mean km/h": +((moved / all.length / seconds) * 3.6).toFixed(1), "within 40 m, on average": +(near / seconds).toFixed(1), "longest wait, s": +longest.toFixed(1), "touching, frames": touches, "hits on the walker, frames": hits, "family crossings": family.reduce((n, p) => n + p.turns, 0), "family struck, frames": struck, "family longest wait, s": +longestAtKerb.toFixed(1) });
if (longest > 45) fail("somebody is stuck");
if (touches > 90) fail("vehicles drive through each other");
if (struck) fail("a vehicle hits the crossing family");
if (longestAtKerb > 90 || family.some((p) => p.turns < 8)) fail("the family cannot cross");
if (hits) fail("a vehicle hits the walker");
}
console.table(rows);
for (const [what, n] of failures) console.log("FAIL", what, n);
console.log(failures.size ? "FAILED" : "PASS");
process.exitCode = failures.size ? 1 : 0;
