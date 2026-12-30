// Lanes and driving without a browser: node tools/traffic/check.mjs
import {Worker, workerData, parentPort} from "node:worker_threads";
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

if (!parentPort) for (const r of routes) {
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
function simulate(seed) {
  const reported = new Set();
  function incident(reason,t,a,b) {
    if (reported.has(reason)) return;
    reported.add(reason);
    const describe = p => [p.kind ?? "rider",p.id,p.x.toFixed(3),p.z.toFixed(3),p.v.toFixed(2),p.yaw?.toFixed(3)].join(" ");
    console.log(seed,t.toFixed(3),reason,"kind id x z speed yaw",describe(a),b ? describe(b) : "");
  }
  let riderHits = 0;
  const rand = random(seed);
  const zebra = createZebra();
  const { all, step } = createDrive(["bus", "auto", "auto", "auto", "auto", "auto", "car", "car", "car", "car", "scooter", "scooter", "scooter", "scooter", "scooter", "carrier"], rand, zebra);
  const people = createRoutines(), family = people.filter((p) => p.routine.crossing);
  let struck = 0, longestAtKerb = 0;
  const still = new Map();
  let illegalWalk = 0;
  const previous = all.map(a => a.s);
  const entries = all.map(() => 0), reds = all.map(() => 0);
  const committedWait = all.map(() => 0);
  let longestCommitted = 0;
  let longest = 0, touches = 0, hits = 0, moved = 0, near = 0;
  const dt = 1 / 30, walker = { x: 12, z: 0 }, seconds = 600;
  let angle = 0, v = 0;
  for (let t = 0; t < seconds; t += dt) {
    const cycle = t % 40, on = cycle < 12; // stands at the kerb first
    walker.x = on ? 10.4 + Math.max(0, cycle - 1.5) * 1.4 : 999;
    walker.z = on ? 4 : 999;
    // The rider goes round, then stands on the ring, then is gone. He starts only where there is room, and brakes for what is ahead, as in the game.
    const phase = t % 115, spot = (a) => [14.6 * Math.cos(a), 14.6 * Math.sin(a)];
    if (phase < dt) for (angle = 0, v = 0; angle < 6 && all.some((a) => a.spots.some((s) => Math.hypot(s.x - spot(angle)[0], s.z - spot(angle)[1]) < 6)); angle += 0.1);
    let cap = phase < 40 ? 7 : 0;
    for (let d = 0.9; d < 7; d += 0.4) {
      const [px, pz] = spot(angle + d / 14.6);
      if (all.some((a) => a.spots.some((s) => Math.hypot(s.x - px, s.z - pz) < SIZE[a.kind].half + 0.4))) { cap = Math.min(cap, Math.sqrt(13 * Math.max(0, d - 1))); break; }
    }
    v = cap < v ? Math.max(cap, v - 15 * dt) : Math.min(cap, v + 3 * dt);
    angle += (v * dt) / 14.6;
    const c = Math.cos(angle), s = Math.sin(angle);
    const rider = phase < 55 ? [-.6,0,.6].map(d => ({
      x:14.6*c-d*s, z:14.6*s+d*c, r:.75, v, vx:-v*s, vz:v*c
    })) : [];
    const firstStep = !zebra.walking;
    advance(people, dt, rider[1] ?? { x: 0, z: -400 }, zebra);
    if (firstStep && zebra.walking && zebra.signals.pedestrian !== "green") illegalWalk++;
    walker.vx = on && cycle > 1.5 ? 1.4 : 0;
    step(dt, on ? [walker,...rider] : rider);
    for (const p of family) {
      still.set(p, p.distance > 0 || p.pause > 0 ? 0 : (still.get(p) ?? 0) + dt);
      longestAtKerb = Math.max(longestAtKerb, still.get(p));
      for (const a of all) if (a.v > 0.4 && a.spots.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < SIZE[a.kind].half + 0.25)) struck++;
    }
    for (const a of all) {
      const half = SIZE[a.kind].length / 2, line = a.route.stop;
      if (previous[a.id] + half <= line && a.s + half > line) {
        entries[a.id]++;
        if (zebra.signals.aspect(a.route.from) !== "green") reds[a.id]++;
      }
      previous[a.id] = a.s;
      const committed = a.s + half > line && a.s - half <= a.route.exitClear;
      committedWait[a.id] = committed && a.v < 0.5 ? committedWait[a.id] + dt : 0;
      longestCommitted = Math.max(longestCommitted, committedWait[a.id]);
      const front = a.spots.at(-1);
      // A rider who comes from behind, faster and the same way, and cuts in was not run over (the same rule as in drive.ts).
      const overtakes = v > a.v && (Math.sin(a.yaw) * rider[1]?.vx + Math.cos(a.yaw) * rider[1]?.vz) / v > 0.75;
      if (a.v > 1 && !overtakes) for (const point of rider) {
        if (Math.hypot(front.x-point.x,front.z-point.z) < SIZE[a.kind].half+0.42 && // his real width, not the distance drivers keep
            (point.x-a.x)*Math.sin(a.yaw)+(point.z-a.z)*Math.cos(a.yaw) > SIZE[a.kind].length*.25) {
          incident("front contact",t,a,point);
          riderHits++;
          break;
        }
      }
      longest = Math.max(longest, a.waited);
      moved += a.v * dt;
      if (Math.hypot(a.x, a.z) < 40) near += dt;
      if (![a.x, a.z, a.yaw, a.v].every(Number.isFinite)) fail("a vehicle has no place");
      if (on && a.v > 1 && a.spots.some((s) => Math.hypot(s.x - walker.x, s.z - walker.z) < SIZE[a.kind].half + 0.2)
        // Somebody who walks into the side of a passing vehicle was not run over.
        && (walker.x - a.x) * Math.sin(a.yaw) + (walker.z - a.z) * Math.cos(a.yaw) > SIZE[a.kind].length * 0.25) { hits++; incident("walker contact",t,a,{...walker,kind:"walker",v:1.4}); }
      for (const b of all) if (b.id > a.id && Math.abs(a.x-b.x)<11 && Math.abs(a.z-b.z)<11 && a.spots.some((s) => b.spots.some((o) => Math.hypot(s.x - o.x, s.z - o.z) < SIZE[a.kind].half + SIZE[b.kind].half - 0.12))) { touches++; incident("overlap",t,a,b); }
    }
  }
  rows.push({ seed, riderHits, red: reds.reduce((a,b)=>a+b), entries: entries.reduce((a,b)=>a+b), "committed wait, s": +longestCommitted.toFixed(1), "mean km/h": +((moved / all.length / seconds) * 3.6).toFixed(1), "within 40 m, on average": +(near / seconds).toFixed(1), "longest wait, s": +longest.toFixed(1), "touching, frames": touches, "hits on the walker, frames": hits, "family crossings": family.reduce((n, p) => n + p.turns, 0), "family struck, frames": struck, "family longest wait, s": +longestAtKerb.toFixed(1) });
  if (longestCommitted > 45 || longest > 120 || entries.some(n => n < 3)) fail("somebody is stuck");
  if (reds.some(Boolean)) fail("a vehicle crossed a closed signal");
  if (illegalWalk) fail("the family started without a walk signal");
  if (riderHits) fail("front contact with rider");
  if (touches > 90) fail("vehicles drive through each other");
  if (struck) fail("a vehicle hits the crossing family");
  if (longestAtKerb > 90 || family.some((p) => p.turns < 8)) fail("the family cannot cross");
  if (hits) fail("a vehicle hits the walker");
}
if (parentPort) {
  simulate(workerData);
  parentPort.postMessage({rows,failures});
} else {
  const seeds = process.env.TRACE ? [+process.env.TRACE] : Array.from({length:20}, (_, i) => i * 7919 + 5);
  await Promise.all(Array.from({length:4},async () => {
    while (seeds.length) {
      const result = await new Promise((resolve,reject) => {
        const worker = new Worker(new URL(import.meta.url),{workerData:seeds.shift()});
        let data;
        worker.once("message", value => data=value);
        worker.once("error",reject);
        worker.once("exit",code => code || !data ? reject(new Error("seed failed")) : resolve(data));
      });
      rows.push(...result.rows);
      for (const [reason] of result.failures) fail(reason);
    }
  }));
  console.table(rows.sort((a,b)=>a.seed-b.seed));
  for (const [what, n] of failures) console.log("FAIL", what, n);
  console.log(failures.size ? "FAILED" : "PASS");
  process.exitCode = failures.size ? 1 : 0;
}
