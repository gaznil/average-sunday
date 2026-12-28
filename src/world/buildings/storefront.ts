import type { BufferGeometry, Matrix4 } from "three/webgpu";
import { box, quad } from "../street/kit.ts";
import type { GeometryBatch } from "./geometry.ts";
import type { Interior } from "./interiorArt.ts";
import type { makeSignAtlas } from "./signAtlas.ts";

const counters: Record<Interior, { width: number; offset: number; height: number; colour: string }> = {
  bakery: { width: 0.52, offset: -0.19, height: 0.62, colour: "#8f9a80" },
  pharmacy: { width: 0.76, offset: -0.05, height: 0.86, colour: "#9fae9d" },
  cafe: { width: 0.29, offset: 0.30, height: 0.68, colour: "#ac8a65" },
  textile: { width: 0.62, offset: -0.12, height: 0.76, colour: "#9c724c" },
  hardware: { width: 0.46, offset: 0.16, height: 0.74, colour: "#7d7466" },
  mobile: { width: 0.58, offset: -0.08, height: 0.84, colour: "#4a74a8" },
  provisions: { width: 0.44, offset: -0.22, height: 0.72, colour: "#a4956e" },
  bank: { width: 0.23, offset: -0.33, height: 0.72, colour: "#9faea3" },
};

/** Local +Z faces the street. Every surface uses the same material as the sign boards. */
export function addShopInterior(
  batch: GeometryBatch, atlas: ReturnType<typeof makeSignAtlas>, place: Matrix4, kind: Interior,
  x: number, w: number, low: number, high: number, depth = 0.62,
) {
  const left = x - w / 2, right = x + w / 2, back = -depth;
  const h = high - low, middle = (high + low) / 2;
  const add = (g: BufferGeometry, colour: string) => batch.add(atlas.material, atlas.solid(g, colour), 1, place);
  if (depth >= 1.6) add(box(w, h, 0.12, [x, middle, back - 0.06]), "#969984");
  batch.add(atlas.material, atlas.room(kind, w, h).translate(x, middle, back + 0.002), 1, place);
  add(quad([left, low, 0], [left, low, back], [left, high, back], [left, high, 0]), "#aaa28a");
  add(quad([right, low, back], [right, low, 0], [right, high, 0], [right, high, back]), "#a6a087");
  add(quad([left, low, 0], [right, low, 0], [right, low, back], [left, low, back]), "#988f79");
  add(quad([left, high, back], [right, high, back], [right, high, 0], [left, high, 0]), "#a7a18d");
  const counter = counters[kind];
  const cx = x + w * counter.offset, cw = Math.min(w * counter.width, w - 0.2);
  const ch = Math.min(counter.height, h * 0.37), cz = -depth * 0.46;
  const foot = 0.065;
  add(box(cw - 0.04, foot, 0.25, [cx, low + foot / 2, cz]), "#787461");
  add(box(cw, ch - foot, 0.30, [cx, low + (ch + foot) / 2, cz]), counter.colour);
  const front = cz + 0.151;
  const panels = Math.ceil(cw / 0.59);
  for (let panel = 1; panel < panels; panel++) {
    const joint = cx - cw / 2 + cw * panel / panels;
    add(quad([joint, low + foot, front], [joint + 0.009, low + foot, front],
      [joint + 0.009, low + ch, front], [joint, low + ch, front]), "#918777");
  }
  add(box(cw + 0.07, 0.045, 0.35, [cx, low + ch, cz]), "#d9c8a8");
}
