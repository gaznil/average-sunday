// Windows you can look into. There is no room behind the glass: each pixel works out where its line of sight would end in one.
// Costs no triangles. Rooms are world cells, so neighbouring windows of one storey share the cell size but not the contents.
import { AdditiveBlending, MeshBasicNodeMaterial } from "three/webgpu";
import {
  abs, cameraPosition, cross, dot, float, floor, fract, hash, max, min, mix, normalize, normalWorldGeometry, positionWorld, pow, select, smoothstep, step, uv, vec2, vec3, vec4, vertexColor,
} from "three/tsl";
import { clockNightUniform } from "../core/clock.ts";

type Node = any;

const WIDE = 3.1, STOREY = 3.4, CEILING = 3.0;
/** The figure stands this far behind the glass. */
const STANDS = 1.3;

export function rooms(evening: boolean, dust: (metres: Node) => Node): MeshBasicNodeMaterial {
  // Unlit: the low sun would wash over the pane and hide the room.
  const made = new MeshBasicNodeMaterial();
  made.vertexColors = true;
  const P: Node = positionWorld, n: Node = normalize(normalWorldGeometry);
  const t: Node = normalize(cross(vec3(0, 1, 0), n).add(vec3(1e-5, 0, 0)));
  const look: Node = P.sub(cameraPosition).normalize();
  const dir: Node = vec3(dot(look, t), look.y, max(dot(look, n).negate(), 0.06)).toVar();
  const along: Node = dot(P, t), column: Node = floor(along.div(WIDE)), level: Node = floor(P.y.div(STOREY));
  const seed: Node = column.mul(17).add(level.mul(131)).add(floor(dot(P, n).mul(0.5).add(0.37)).mul(7)).add(20000).toVar();
  const chance = (k: number): Node => (hash as any)(seed.add(k * 997));
  const shop: Node = level.lessThan(0.5).toVar();

  const at: Node = vec3(along.sub(column.mul(WIDE)), P.y.sub(level.mul(STOREY)), 0).toVar();
  const deep: Node = select(shop, float(3), float(3.6));
  const safe = (v: Node): Node => select(abs(v).lessThan(1e-3), float(1e-3), v);
  const tx: Node = step(0, dir.x).mul(WIDE).sub(at.x).div(safe(dir.x)).toVar(), ty: Node = step(0, dir.y).mul(CEILING - 0.12).add(0.12).sub(at.y).div(safe(dir.y)).max(0).toVar();
  const tz: Node = deep.div(dir.z).toVar();
  const reach: Node = min(tx, min(ty, tz)).toVar();
  const hit: Node = at.add(dir.mul(reach)).toVar();
  const level2: Node = ty.lessThan(min(tx, tz)), side: Node = tx.lessThan(tz);

  const plaster: Node = mix(mix(vec3(0.62, 0.52, 0.38), vec3(0.4, 0.52, 0.46), step(0.5, chance(1))), vec3(0.42, 0.5, 0.6), step(0.75, chance(2)));
  const u: Node = select(side, hit.z, hit.x);
  // Goods: boxes and packets of any colour on shelves 38 cm apart. Upstairs only a cupboard here and there.
  const shelf: Node = hit.y.div(0.38), row: Node = floor(shelf), slot: Node = u.div(0.19), item: Node = floor(slot).add(row.mul(61)).add(seed.mul(3));
  const tint: Node = vec3((hash as any)(item), (hash as any)(item.add(7919)), (hash as any)(item.add(104729)));
  const tall: Node = (hash as any)(item.add(31)).mul(0.4).add(0.45);
  const packet: Node = step(fract(shelf), tall).mul(step(0.08, fract(slot))).mul(step(0.05, fract(shelf)));
  const goods: Node = mix(vec3(0.09, 0.06, 0.04), mix(vec3(dot(tint, vec3(0.333))), tint, 0.5).mul(vec3(0.8, 0.62, 0.42)).mul((hash as any)(item.add(977)).mul(0.8).add(0.3)), packet);
  const stocked: Node = select(shop, step(hit.y, 2.35), step(hit.y, 1.9).mul(step(0.62, chance(3))).mul(step(u, 1.5)));
  const upright: Node = mix(plaster, goods, stocked);
  const flat: Node = select(dir.y.greaterThan(0), vec3(0.6, 0.57, 0.5), vec3(0.2, 0.15, 0.12));
  const lamp: Node = mix(vec3(1, 0.66, 0.34), vec3(0.86, 1, 0.92), step(select(shop, float(0.45), float(0.66)), chance(4)));
  const toLamp: Node = hit.sub(vec3(WIDE / 2, CEILING - 0.25, 1.5));
  const falloff: Node = float(1.25).div(dot(toLamp, toLamp).mul(0.4).add(0.55));
  // The tube itself, on the ceiling.
  const tube: Node = select(level2, step(0, dir.y).mul(step(abs(hit.x.sub(WIDE / 2)), 0.6)).mul(step(abs(hit.z.sub(1.5)), 0.05)), float(0));
  let room: Node = select(level2, flat, upright).mul(falloff).mul(lamp).add(lamp.mul(tube).mul(4)).toVar();

  // Somebody in there: a head, shoulders, a shirt.
  const there: Node = at.add(dir.mul(float(STANDS).div(dir.z))).toVar(), x: Node = abs(there.x.sub(chance(5).mul(1.9).add(0.6))).toVar();
  const head: Node = step(vec2(x, there.y.sub(1.58)).mul(vec2(1.15, 0.92)).length(), 0.105);
  const trunk: Node = step(there.y, 1.44).mul(step(x, mix(float(0.23), float(0.09), smoothstep(1.3, 1.45, there.y))));
  const shirt: Node = mix(vec3(0.5, 0.48, 0.44), vec3(chance(6), chance(7), chance(8)).mul(0.55), 0.7);
  const seen: Node = step(STANDS, reach.mul(dir.z)).mul(step(select(shop, float(0.35), float(0.72)), chance(9)));
  room = (mix(room, mix(shirt, vec3(0.2, 0.11, 0.07), head).mul(lamp).mul(0.55), seen.mul(max(head, trunk))));

  // Curtains upstairs, lit from behind.
  const drawn: Node = chance(10).sub(0.42).mul(1.8).clamp(0, 1).mul(WIDE);
  const cloth: Node = mix(vec3(0.5, 0.22, 0.12), vec3(0.45, 0.42, 0.3), step(0.5, chance(11))).mul(abs(fract(at.x.mul(5.5)).sub(0.5)).mul(0.9).add(0.55));
  room = (select(shop, room, mix(room, cloth.mul(lamp).mul(0.42), step(at.x, drawn))));

  const night: Node = clockNightUniform();
  const on: Node = select(shop, float(1), mix(float(0.13), float(0.6), step(0.38, chance(12))));
  const power: Node = mix(float(0.6), float(1.7), night);
  // The street in the glass: more of it the flatter you look.
  const grazing: Node = pow(dir.z.oneMinus(), 5).mul(0.6).add(0.045);
  const up: Node = look.y, sky: Node = mix(vec3(0.36, 0.31, 0.26), vec3(0.4, 0.43, 0.47), smoothstep(-0.05, 0.35, up)).mul(mix(float(1.6), float(0.45), night));
  const film: Node = dust(vec2(along, P.y));
  made.colorNode = vec4(mix(room.mul(on).mul(power).mul(film.mul(0.5).oneMinus()), sky, grazing).mul((vertexColor() as Node).g.mul(0.35).add(0.72)), 1);
  return made;
}

/** Light that falls out of an open shop on the pavement: brightest at the sill, gone after three metres. */
export function spill(): MeshBasicNodeMaterial {
  const made = new MeshBasicNodeMaterial();
  made.vertexColors = true;
  made.transparent = true;
  made.depthWrite = false;
  made.blending = AdditiveBlending;
  made.fog = false;
  const side: Node = abs((uv() as any).x.sub(0.5)).mul(2), out: Node = (uv() as any).y;
  made.colorNode = vec4((vertexColor() as Node).rgb.mul(smoothstep(1, 0.25, side)).mul(pow(out.oneMinus(), 1.7)).mul(mix(float(0.08), float(1), clockNightUniform())), 1);
  return made;
}
