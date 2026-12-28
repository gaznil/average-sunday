import { PlaneGeometry, Vector3 } from "three/webgpu";
import type { Collider, Context } from "../../core/types.ts";
import { Batch, bevelBox, box, contact, cylinder, matrix, paint, quad, random, tube, type Point3 } from "../../world/street/kit.ts";

const white: Point3 = [0.76, 0.73, 0.66];
const offWhite: Point3 = [0.66, 0.64, 0.59];
const concrete: Point3 = [0.42, 0.40, 0.37];
const pvc: Point3 = [0.56, 0.55, 0.52];
const glass: Point3 = [0.042, 0.075, 0.084];
const dark: Point3 = [0.044, 0.039, 0.034];
const steel: Point3 = [0.22, 0.23, 0.24];
const orange: Point3 = [0.69, 0.077, 0.021];
const blue: Point3 = [0.038, 0.16, 0.48];
const yellow: Point3 = [0.86, 0.57, 0.05];
const linePaint: Point3 = [0.43, 0.41, 0.37];
const yellowLine: Point3 = [0.50, 0.37, 0.12];
const oilCans: Point3[] = [[0.64, 0.10, 0.06], [0.78, 0.56, 0.06], [0.07, 0.24, 0.54], [0.10, 0.38, 0.18], [0.58, 0.56, 0.52]];

export function buildPumps(ctx: Context, batch: Batch, material: Parameters<Batch["add"]>[0], shadows: Batch, colliders: Collider[]) {
  // Single sign atlas (1 draw call): rows 0..2 are station headers; row 3 holds pump LCD screens and numbers 1..4.
  const signs = ctx.look.sign((g, w, h) => {
    const rowH = h / 4;
    const headers = [["Indian Oil", "#b63c16"], ["Bharat Petroleum", "#164596"], ["Indian Oil   |   Fuel", "#22292b"]];
    headers.forEach(([label, fill], i) => {
      const top = rowH * i;
      g.fillStyle = fill;
      g.fillRect(0, top, w, rowH);
      g.fillStyle = "#fff5de";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "700 40px Arial";
      g.fillText(label, w / 2, top + rowH / 2, w - 36);
    });
    // Row 3 left half (u: 0..0.5): digital fuel dispenser screen.
    const r3 = rowH * 3;
    g.fillStyle = "#18211d";
    g.fillRect(0, r3, w / 2, rowH);
    g.fillStyle = "#6e865c";
    g.fillRect(14, r3 + 8, w / 2 - 28, rowH - 16);
    g.fillStyle = "#152014";
    g.textAlign = "right";
    g.textBaseline = "middle";
    g.font = "700 22px monospace";
    g.fillText("Rs 420.00", w / 2 - 22, r3 + rowH * 0.34);
    g.font = "700 18px monospace";
    g.fillText("04.02 L", w / 2 - 22, r3 + rowH * 0.69);
    // Row 3 right half (u: 0.5..1.0): four pump number plaques (1, 2, 3, 4).
    const numW = (w / 2) / 4;
    for (let n = 0; n < 4; n++) {
      const x = w / 2 + n * numW;
      g.fillStyle = "#1d2228";
      g.fillRect(x, r3, numW, rowH);
      g.strokeStyle = "#e8d8b0";
      g.lineWidth = 3;
      g.strokeRect(x + 5, r3 + 5, numW - 10, rowH - 10);
      g.fillStyle = "#fff5de";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "700 42px Arial";
      g.fillText(String(n + 1), x + numW / 2, r3 + rowH / 2 + 2);
    }
  }, 512, 256);

  function station(x: number, z: number, yaw: number, indian: boolean) {
    const base = matrix([x, 0, z], yaw);
    const fascia = indian ? orange : blue, trim = indian ? dark : yellow;
    const solid = (w: number, h: number, d: number, p: Point3, tint: Point3, rounded = false) =>
      batch.add(material, rounded ? bevelBox(w, h, d, p, 0.05) : box(w, h, d, p), tint, base);
    const pipe = (r: number, h: number, p: Point3, tint: Point3 = pvc, sides = 6) =>
      batch.add(material, cylinder(r, r, h, sides, p), tint, base);
    const shade = (w: number, d: number, p: Point3) => shadows.add("contact", contact(w, d, p), 1, base);
    const obstacle = (p: Point3, half: Point3) => {
      const at = new Vector3(...p).applyMatrix4(base);
      colliders.push({ center: at.toArray(), half, yaw });
    };
    const signRect = (w: number, h: number, p: Point3, u0: number, u1: number, v0: number, v1: number, turn = 0) => {
      const face = new PlaneGeometry(w, h);
      const uv = face.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      }
      if (turn) face.rotateY(turn);
      batch.add(signs, face.translate(...p), 1, base);
    };
    const rowSign = (w: number, h: number, p: Point3, row: number, turn = 0) =>
      signRect(w, h, p, 0, 1, (3 - row) / 4, (4 - row) / 4, turn);

    // Stained & streaked plastered wall block using "wallWhite" (shared shader paints drips where vertex colour is dark).
    const plasterBlock = (w: number, h: number, d: number, cx: number, y0: number, cz: number, wallTint: Point3, streak = 0.58) => {
      const hw = w / 2, hd = d / 2, top = y0 + h;
      const midY = Math.max(y0 + 0.15, top - streak);
      const lowY = Math.min(midY, y0 + 0.45);
      const shadeAt = (y: number): Point3 => {
        const topDark = y > midY ? 1 - 0.40 * ((y - midY) / Math.max(0.01, top - midY)) : 1;
        const botDark = y < lowY ? 0.80 + 0.20 * ((y - y0) / Math.max(0.01, lowY - y0)) : 1;
        const k = topDark * botDark;
        return [wallTint[0] * k, wallTint[1] * k, wallTint[2] * k];
      };
      const addStrip = (a: Point3, b: Point3, yLow: number, yHigh: number) => {
        const g = quad([a[0], yLow, a[2]], [b[0], yLow, b[2]], [b[0], yHigh, b[2]], [a[0], yHigh, a[2]]);
        batch.add("wallWhite", paint(g, (_x, y) => shadeAt(y)), 1, base);
      };
      const sides: [Point3, Point3][] = [
        [[cx - hw, 0, cz + hd], [cx + hw, 0, cz + hd]], // front +z
        [[cx + hw, 0, cz - hd], [cx - hw, 0, cz - hd]], // back -z
        [[cx + hw, 0, cz + hd], [cx + hw, 0, cz - hd]], // right +x
        [[cx - hw, 0, cz - hd], [cx - hw, 0, cz + hd]], // left -x
      ];
      for (const [a, b] of sides) {
        if (lowY > y0 + 0.02) addStrip(a, b, y0, lowY);
        if (midY > lowY + 0.02) addStrip(a, b, lowY, midY);
        addStrip(a, b, midY, top);
      }
      // Roof deck
      const deck = quad([cx - hw, top, cz + hd], [cx + hw, top, cz + hd], [cx + hw, top, cz - hd], [cx - hw, top, cz - hd]);
      batch.add("wallWhite", paint(deck, [0.58, 0.56, 0.52]), 1, base);
    };

    // Parapet walls with coping around a flat roof.
    const parapet = (w: number, d: number, cx: number, deckY: number, cz: number, wallTint: Point3, ph = 0.54) => {
      const t = 0.16, hw = w / 2, hd = d / 2;
      plasterBlock(w, ph, t, cx, deckY, cz + hd - t / 2, wallTint, 0.28);
      plasterBlock(w, ph, t, cx, deckY, cz - hd + t / 2, wallTint, 0.28);
      plasterBlock(t, ph, d - 2 * t, cx + hw - t / 2, deckY, cz, wallTint, 0.28);
      plasterBlock(t, ph, d - 2 * t, cx - hw + t / 2, deckY, cz, wallTint, 0.28);
      solid(w + 0.08, 0.075, t + 0.08, [cx, deckY + ph + 0.035, cz + hd - t / 2], concrete);
      solid(w + 0.08, 0.075, t + 0.08, [cx, deckY + ph + 0.035, cz - hd + t / 2], concrete);
      solid(t + 0.08, 0.075, d + 0.08, [cx + hw - t / 2, deckY + ph + 0.035, cz], concrete);
      solid(t + 0.08, 0.075, d + 0.08, [cx - hw + t / 2, deckY + ph + 0.035, cz], concrete);
    };

    // Window mounted on any face of a wall (turn = 0 front +z, PI back -z, PI/2 right +x, -PI/2 left -x).
    const wallWindow = (cx: number, cy: number, cz: number, turn: number, ww: number, wh: number, bars = 2) => {
      const m = base.clone().multiply(matrix([cx, cy, cz], turn));
      const put = (w: number, h: number, d: number, p: Point3, tint: Point3) =>
        batch.add(material, box(w, h, d, p), tint, m);
      put(ww, wh, 0.04, [0, 0, 0.01], glass);
      put(ww + 0.10, 0.065, 0.09, [0, wh / 2 + 0.02, 0.03], offWhite);
      put(ww + 0.14, 0.07, 0.14, [0, -wh / 2 - 0.03, 0.05], concrete);
      for (const s of [-1, 1]) put(0.055, wh, 0.08, [s * (ww / 2 + 0.02), 0, 0.03], offWhite);
      for (let i = 1; i <= bars; i++) {
        put(0.034, wh - 0.04, 0.055, [-ww / 2 + (ww * i) / (bars + 1), 0, 0.035], steel);
      }
      put(ww - 0.04, 0.028, 0.05, [0, 0, 0.035], steel);
      // Kerala concrete chajja sunshade overhang above the window.
      put(ww + 0.24, 0.075, 0.34, [0, wh / 2 + 0.10, 0.16], concrete);
      // Darkened wall stain patch below the sill.
      const stain = quad([-ww / 2, -wh / 2 - 0.48, 0.008], [ww / 2, -wh / 2 - 0.48, 0.008],
        [ww / 2, -wh / 2 - 0.05, 0.008], [-ww / 2, -wh / 2 - 0.05, 0.008]);
      batch.add("wallWhite", paint(stain, (_x, y) => {
        const k = y > -wh / 2 - 0.12 ? 0.56 : 0.90;
        return [k, k, k * 0.96];
      }), 1, m);
    };

    // Entrance or service door on any wall face.
    const wallDoor = (cx: number, cz: number, turn: number, glazed: boolean) => {
      const m = base.clone().multiply(matrix([cx, 0, cz], turn));
      const put = (w: number, h: number, d: number, p: Point3, tint: Point3) =>
        batch.add(material, box(w, h, d, p), tint, m);
      put(1.12, 2.08, 0.09, [0, 1.04, 0.02], steel);
      put(0.98, 1.98, 0.05, [0, 1.02, 0.04], glazed ? offWhite : [0.24, 0.27, 0.30]);
      if (glazed) put(0.74, 1.02, 0.03, [0, 1.38, 0.06], glass);
      put(0.035, 0.34, 0.06, [0.34, 1.02, 0.08], [0.75, 0.75, 0.73]);
      put(1.26, 0.10, 0.44, [0, 0.05, 0.22], concrete);
      put(1.38, 0.08, 0.42, [0, 2.16, 0.20], concrete);
    };

    // Split-AC outdoor condenser mounted on a wall face with brackets, fan grille and copper pipe.
    const acUnit = (cx: number, cy: number, cz: number, turn: number) => {
      const m = base.clone().multiply(matrix([cx, cy, cz], turn));
      const put = (w: number, h: number, d: number, p: Point3, tint: Point3) =>
        batch.add(material, box(w, h, d, p), tint, m);
      put(0.78, 0.52, 0.28, [0, 0, 0.17], [0.68, 0.66, 0.61]);
      put(0.42, 0.40, 0.03, [-0.12, 0, 0.31], dark);
      for (let k = -2; k <= 2; k++) put(0.40, 0.018, 0.035, [-0.12, k * 0.068, 0.32], steel);
      for (const s of [-0.26, 0.26]) {
        put(0.045, 0.045, 0.32, [s, -0.28, 0.16], steel);
        put(0.045, 0.30, 0.045, [s, -0.40, 0.03], steel);
      }
      batch.add(material, tube([[0.39, -0.08, 0.16], [0.54, -0.14, 0.16], [0.56, -0.22, 0.02]], 0.022, 5, 4), dark, m);
    };

    // Canopies and underside LED lamp panels.
    for (const u of indian ? [0] : [-3.95, 3.95]) {
      const w = indian ? 17.2 : 7.35, d = indian ? 10.8 : 6.4, y = indian ? 4.92 : 4.55;
      solid(w, 0.47, d, [u, y, 0], fascia);
      solid(w + 0.07, 0.065, d + 0.07, [u, y + 0.23, 0], trim);
      solid(w, 0.13, d, [u, y - 0.245, 0], white);
      rowSign(indian ? 4.4 : 5.2, 0.46, [u, y - 0.005, d / 2 + 0.016], indian ? 0 : 1);
      obstacle([u, y, 0], [w / 2, 0.31, d / 2]);
      const cols = indian ? [-0.36 * w, -0.12 * w, 0.12 * w, 0.36 * w] : [-0.26 * w, 0.26 * w];
      for (const panel of cols) for (const v of [-d * 0.28, d * 0.28]) {
        solid(1.38, 0.042, 0.52, [u + panel, y - 0.318, v], steel);
        solid(1.22, 0.028, 0.38, [u + panel, y - 0.332, v], [1, 0.96, 0.80]);
      }
    }

    if (indian) {
      // Fill the ground where the mapped building shell (1130886714) was opted out.
      solid(20.4, 0.052, 16, [-0.4, -0.027, -3.8], [0.21, 0.195, 0.18]);
      obstacle([-0.4, -0.026, -3.8], [10.2, 0.026, 8]);
    }

    // Two pump islands with dispensers (dual screens, two hoses & nozzles, numbers), litter bin and oil-can shelf.
    let pumpNo = 0;
    for (const [islandIdx, u] of ([-3.95, 3.95] as const).entries()) {
      solid(2.55, 0.115, 4.45, [u, 0.056, -0.12], [0.33, 0.30, 0.26], true);
      obstacle([u, 0.055, -0.12], [1.25, 0.055, 2.19]);
      shade(3.1, 4.9, [u, 0.012, -0.12]);
      const top = indian ? 4.61 : 4.24;
      solid(0.45, top, 0.45, [u, top / 2, -0.12], white);
      solid(0.49, 0.45, 0.49, [u, 0.33, -0.12], fascia);
      obstacle([u, top / 2, -0.12], [0.24, top / 2, 0.24]);

      // Island litter bin (beside column on one side).
      const binX = u + (islandIdx === 0 ? -0.68 : 0.68), binZ = -0.12;
      batch.add(material, cylinder(0.16, 0.20, 0.58, 8, [binX, 0.115, binZ]), indian ? [0.11, 0.34, 0.18] : [0.08, 0.22, 0.44], base);
      batch.add(material, cylinder(0.21, 0.21, 0.045, 8, [binX, 0.68, binZ]), dark, base);
      batch.add(material, cylinder(0.17, 0.17, 0.015, 8, [binX, 0.70, binZ]), [0.03, 0.03, 0.03], base);

      // Engine-oil display shelf on the opposite side of the column.
      const sx = u + (islandIdx === 0 ? 0.68 : -0.68), sz = -0.12;
      for (const ox of [-0.26, 0.26]) for (const oz of [-0.13, 0.13]) solid(0.03, 1.08, 0.03, [sx + ox, 0.65, sz + oz], steel);
      solid(0.56, 0.16, 0.04, [sx, 1.24, sz], fascia);
      for (let tier = 0; tier < 3; tier++) {
        const ty = 0.26 + tier * 0.32;
        solid(0.54, 0.025, 0.28, [sx, ty, sz], steel);
        for (let c = 0; c < 4; c++) {
          const cx = sx - 0.18 + c * 0.12;
          solid(0.075, 0.18, 0.095, [cx, ty + 0.105, sz], oilCans[(c + tier * 2 + islandIdx) % oilCans.length]);
        }
      }

      for (const v of [-1.36, 1.23]) {
        const n = pumpNo++;
        solid(0.92, 1.48, 0.56, [u, 0.85, v], white, true);
        solid(0.96, 0.20, 0.60, [u, 1.56, v], fascia);
        // Dual-sided screen, keypad and pump number plaque.
        const nU0 = 0.5 + n * 0.125, nU1 = nU0 + 0.125;
        for (const dir of [1, -1]) {
          const fz = v + dir * 0.286;
          solid(0.72, 0.31, 0.022, [u, 1.18, fz], dark);
          signRect(0.64, 0.24, [u, 1.18, fz + dir * 0.015], 0.02, 0.48, 0.02, 0.23, dir < 0 ? Math.PI : 0);
          solid(0.28, 0.18, 0.02, [u + dir * 0.18, 0.86, fz], steel);
          signRect(0.22, 0.17, [u, 1.56, v + dir * 0.308], nU0 + 0.008, nU1 - 0.008, 0.015, 0.235, dir < 0 ? Math.PI : 0);
        }
        // Two hoses, nozzles and side holsters (left & right of dispenser).
        for (const side of [-1, 1]) {
          const hx = u + side * 0.47;
          solid(0.07, 0.34, 0.16, [hx, 1.06, v], dark);
          // Nozzle body & spout seated in holster.
          solid(0.06, 0.14, 0.08, [hx + side * 0.025, 0.99, v], steel);
          solid(0.025, 0.16, 0.025, [hx + side * 0.025, 1.13, v], [0.58, 0.59, 0.60]);
          batch.add(material, tube([
            [u + side * 0.44, 1.30, v + side * 0.08],
            [u + side * 0.67, 0.72, v + side * 0.08],
            [u + side * 0.58, 0.42, v - side * 0.04],
            [hx + side * 0.025, 0.92, v],
          ], 0.020, 7, 5), dark, base);
        }
        obstacle([u, 0.82, v], [0.47, 0.72, 0.29]);
        for (const side of [-0.91, 0.91]) {
          const gz = v + (v > 0 ? 0.42 : -0.42);
          for (let band = 0; band < 4; band++) solid(0.13, 0.15, 0.13, [u + side, 0.18 + band * 0.15, gz], band % 2 ? yellow : dark);
          obstacle([u + side, 0.42, gz], [0.072, 0.42, 0.072]);
        }
      }
    }

    // Office building: stained plaster walls, wrap-around painted band, parapet, windows on all sides, doors, roof tank, pipes, AC.
    const officeZ = indian ? -7.15 : -4.9, officeW = indian ? 9.0 : 7.7, officeD = 2.8, officeH = 2.85;
    const wallTint: Point3 = indian ? [0.95, 0.93, 0.88] : [0.91, 0.90, 0.86];
    plasterBlock(officeW, officeH, officeD, 0, 0, officeZ, wallTint, 0.65);
    parapet(officeW, officeD, 0, officeH, officeZ, wallTint, 0.54);
    // Painted fascia band wrapping all four sides of the office.
    solid(officeW + 0.12, 0.26, officeD + 0.12, [0, 2.52, officeZ], fascia);
    solid(officeW + 0.14, 0.08, officeD + 0.14, [0, 2.34, officeZ], trim);

    // Front (+z): entrance door + two wide windows.
    wallDoor(-0.4, officeZ + officeD / 2, 0, true);
    wallWindow(-2.75, 1.52, officeZ + officeD / 2, 0, 2.05, 1.08, 3);
    wallWindow(2.25, 1.52, officeZ + officeD / 2, 0, 2.05, 1.08, 3);
    // Back (-z): service door + office window + high ventilator window (fixes blank back of Bharat Petroleum!).
    wallDoor(officeW / 2 - 1.35, officeZ - officeD / 2, Math.PI, false);
    wallWindow(-1.85, 1.50, officeZ - officeD / 2, Math.PI, 1.85, 1.02, 2);
    wallWindow(0.65, 1.82, officeZ - officeD / 2, Math.PI, 0.95, 0.50, 2);
    // Sides (+x and -x): windows on exposed side walls.
    wallWindow(officeW / 2, 1.50, officeZ, Math.PI / 2, 1.30, 0.98, 2);
    if (!indian) wallWindow(-officeW / 2, 1.50, officeZ, -Math.PI / 2, 1.30, 0.98, 2);

    // Roof water tank on concrete plinth + feed pipe over parapet + vertical rainwater & plumbing downpipes.
    const tankX = indian ? 2.4 : -1.8, tankZ = officeZ - 0.15;
    solid(1.25, 0.24, 1.25, [tankX, officeH + 0.12, tankZ], concrete);
    batch.add(material, cylinder(0.50, 0.48, 1.02, 10, [tankX, officeH + 0.24, tankZ]), [0.06, 0.08, 0.10], base);
    batch.add(material, cylinder(0.22, 0.20, 0.10, 8, [tankX, officeH + 1.26, tankZ]), [0.09, 0.11, 0.14], base);
    // Feed pipe from tank to back wall downpipe.
    const pipeX = tankX - 0.42, backWallZ = officeZ - officeD / 2 - 0.06;
    solid(0.055, 0.055, Math.abs(tankZ - backWallZ) + 0.1, [pipeX, officeH + 0.58, (tankZ + backWallZ) / 2], pvc);
    pipe(0.036, officeH + 0.56, [pipeX, 0.05, backWallZ], pvc);
    // Rainwater downpipes at rear corners with dark wall clamps.
    for (const px of [-officeW / 2 + 0.22, officeW / 2 - 0.22]) {
      pipe(0.044, officeH + 0.12, [px, 0.08, backWallZ], pvc);
      for (const cy of [0.65, 1.55, 2.45]) solid(0.11, 0.035, 0.10, [px, cy, backWallZ + 0.02], dark);
    }
    // Outdoor split-AC unit mounted on back/side wall (clearly visible from behind and beside).
    if (indian) acUnit(officeW / 2, 1.85, officeZ - 0.65, Math.PI / 2);
    else acUnit(-0.35, 1.72, officeZ - officeD / 2, Math.PI);

    obstacle([0, 1.65, officeZ], [officeW / 2, 1.65, officeD / 2]);
    shade(officeW + 0.7, officeD + 0.7, [0, 0.012, officeZ]);

    // Faded forecourt lane lines and soft oil stains in the refuelling bays.
    for (const u of [-6.9, -0.55, 0.55, 6.9]) {
      for (let v = -2.8; v <= 2.4; v += 1.65) {
        solid(0.11, 0.006, 1.05, [u, 0.005, v], Math.abs(u) < 1 ? yellowLine : linePaint);
      }
    }
    // Where engines stand, oil drips: a few wider spots, many small ones, drawn out along the way the cars roll. No two bays alike.
    const drip = random(indian ? 71 : 72);
    for (const [ox, oz] of [[-6.2, -1.2], [-6, 1.3], [-1.7, -1.3], [-1.6, 1.2], [1.7, -1.1], [1.6, 1.3], [6.1, -1.2], [6, 1.2]]) {
      const used = drip(0.35, 1);
      for (let i = 0; i < 4 + used * 9; i++) {
        const size = i < 2 ? drip(0.22, 0.42) * used : drip(0.05, 0.17), spread = 0.16 + i * 0.045;
        shade(size, size * drip(0.9, 2.3), [ox + drip(-1, 1) * spread, 0.004 + i * 0.0002, oz + drip(-1, 1) * spread * 1.9]);
      }
    }

    if (indian) {
      // Taller service block beside the Indian Oil office: stained plaster, parapet, windows, band.
      plasterBlock(2.7, 4.05, 3.1, -5.9, 0, officeZ, [0.85, 0.80, 0.73], 0.75);
      parapet(2.7, 3.1, -5.9, 4.05, officeZ, [0.85, 0.80, 0.73], 0.45);
      solid(2.82, 0.24, 3.22, [-5.9, 3.72, officeZ], orange);
      wallWindow(-5.9, 2.65, officeZ + 1.55, 0, 1.25, 0.92, 2);
      wallWindow(-5.9, 2.65, officeZ - 1.55, Math.PI, 1.25, 0.92, 2);
      wallWindow(-7.25, 2.65, officeZ, -Math.PI / 2, 1.20, 0.90, 2);
      obstacle([-5.9, 2.25, officeZ], [1.35, 2.25, 1.55]);

      // Tall price sign at the south end.
      solid(1.36, 3.6, 0.33, [8.2, 1.8, 6.2], orange, true);
      solid(1.26, 1.48, 0.345, [8.2, 1.76, 6.2], dark);
      rowSign(1.21, 0.32, [8.2, 3.15, 6.38], 2);
      for (let i = 0; i < 3; i++) solid(0.69, 0.085, 0.018, [8.2, 1.35 + i * 0.36, 6.382], [0.72, 0.43, 0.1]);
      obstacle([8.2, 1.8, 6.2], [0.69, 1.8, 0.18]);

      // Low planter with hoop fence between the two open driveways.
      solid(6.1, 0.23, 1.24, [0, 0.115, 8], [0.39, 0.32, 0.27], true);
      solid(5.91, 0.085, 1.08, [0, 0.24, 8], [0.26, 0.15, 0.08]);
      obstacle([0, 0.35, 8], [3.05, 0.35, 0.62]);
      for (let u = -2.7; u <= 2.8; u += 0.54) {
        batch.add(material, tube([[u - 0.23, 0.23, 8.49], [u - 0.18, 0.64, 8.49], [u + 0.18, 0.64, 8.49],
          [u + 0.23, 0.23, 8.49]], 0.018, 7, 4), dark, base);
        const shrub = bevelBox(0.47, 0.29, 0.55, [u, 0.35 + 0.05 * Math.sin(u * 7), 8], 0.12);
        batch.add(material, shrub, [0.17, 0.24 + 0.04 * Math.sin(u * 9), 0.09], base);
      }
    } else {
      // Flush red paver border along the road edge (no raised kerb).
      for (let u = -7.2; u <= 7.2; u += 0.48) {
        solid(0.44, 0.014, 0.28, [u + 0.22, 0.007, 3.3], [0.32, 0.14, 0.105]);
      }
    }
  }

  station(42.2, -9.4, -Math.PI / 2, true);
  station(-37.6, 70.1, -1.18, false);
}
