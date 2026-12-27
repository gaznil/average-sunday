import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, ExtrudeGeometry, Group,
  InstancedMesh, LatheGeometry, Matrix4, Mesh, PlaneGeometry, Quaternion, Shape, TubeGeometry, Vector2, Vector3,
} from "three/webgpu";
import type { Material } from "three/webgpu";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Look, SurfaceName } from "../../core/types.ts";

/** Brightness, or linear red/green/blue multipliers. */
export type Tint = number | [number, number, number];
export type Point3 = [number, number, number];

export function random(seed: number) {
  let s = seed >>> 0;
  const next = (low = 0, high = 1) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return low + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (high - low);
  };
  return next;
}

export function matrix([x, y, z]: Point3, ry = 0, rx = 0, rz = 0, scale = 1): Matrix4 {
  return new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz, "YXZ")),
    new Vector3(scale, scale, scale),
  );
}

export function move(g: BufferGeometry, at: Point3, ry = 0, rx = 0, rz = 0): BufferGeometry {
  return g.applyMatrix4(matrix(at, ry, rx, rz));
}

/** Multiplies the vertex colour; `at` may vary it by position. */
export function paint(g: BufferGeometry, tint: Tint | ((x: number, y: number, z: number) => Tint)): BufferGeometry {
  const position = g.getAttribute("position");
  let color = g.getAttribute("color") as BufferAttribute | undefined;
  if (!color) {
    color = new BufferAttribute(new Float32Array(position.count * 3).fill(1), 3);
    g.setAttribute("color", color);
  }
  for (let i = 0; i < position.count; i++) {
    const t = typeof tint === "function" ? tint(position.getX(i), position.getY(i), position.getZ(i)) : tint;
    const [r, gr, b] = typeof t === "number" ? [t, t, t] : t;
    color.setXYZ(i, color.getX(i) * r, color.getY(i) * gr, color.getZ(i) * b);
  }
  return g;
}

/** Non-indexed with position, normal, uv and color, so any two can be merged. */
export function prepare(source: BufferGeometry, tint: Tint = 1): BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source;
  if (!g.getAttribute("normal")) g.computeVertexNormals();
  if (!g.getAttribute("uv")) {
    const p = g.getAttribute("position"), n = g.getAttribute("normal");
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      uv[i * 2] = ax > ay && ax > az ? p.getZ(i) : p.getX(i);
      uv[i * 2 + 1] = ay > ax && ay > az ? p.getZ(i) : p.getY(i);
    }
    g.setAttribute("uv", new BufferAttribute(uv, 2));
  }
  g.clearGroups();
  return paint(g, tint);
}

/** Collects geometry and emits one mesh per material. */
export class Batch {
  private parts = new Map<SurfaceName | Material, BufferGeometry[]>();

  add(key: SurfaceName | Material, g: BufferGeometry, tint: Tint = 1, transform?: Matrix4): void {
    const ready = prepare(g, tint);
    if (transform) ready.applyMatrix4(transform);
    const list = this.parts.get(key);
    if (list) list.push(ready);
    else this.parts.set(key, [ready]);
  }

  build(look: Look, into = new Group()): Group {
    for (const [key, list] of this.parts) {
      const mesh = new Mesh(mergeGeometries(list), typeof key === "string" ? look.surface(key) : key);
      mesh.name = typeof key === "string" ? key : "sign";
      mesh.castShadow = mesh.receiveShadow = true;
      into.add(mesh);
    }
    return into;
  }
}

export function instances(g: BufferGeometry, material: Material, transforms: Matrix4[], tints?: Tint[]): InstancedMesh {
  const mesh = new InstancedMesh(prepare(g), material, transforms.length);
  transforms.forEach((m, i) => mesh.setMatrixAt(i, m));
  tints?.forEach((t, i) => {
    const [r, gr, b] = typeof t === "number" ? [t, t, t] : t;
    mesh.setColorAt(i, new Color(r, gr, b));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Soft shadow patch lying just above the ground. Add it with the "contact" surface. */
export function contact(w: number, d: number, at: Point3 = [0, 0, 0]): BufferGeometry {
  return new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(at[0], at[1] + 0.012, at[2]);
}

/** Box with chamfered edges, centred on `at`. 44 triangles. */
export function bevelBox(w: number, h: number, d: number, at: Point3 = [0, 0, 0], bevel = 0.02): BufferGeometry {
  const b = Math.min(bevel, w / 3, h / 3, d / 3);
  const points: Vector3[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const x = (sx * w) / 2, y = (sy * h) / 2, z = (sz * d) / 2;
    points.push(new Vector3(x, y - sy * b, z - sz * b), new Vector3(x - sx * b, y, z - sz * b), new Vector3(x - sx * b, y - sy * b, z));
  }
  const g = new ConvexGeometry(points);
  g.deleteAttribute("uv");
  return move(g, at);
}

/** Flat quad from four corners, counter-clockwise seen from the front. */
export function quad(a: Point3, b: Point3, c: Point3, d: Point3): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3));
  g.computeVertexNormals();
  return g;
}

/** Sharp box with no hidden-face savings: 12 triangles, for thin steel and distant trim. */
export function box(w: number, h: number, d: number, at: Point3 = [0, 0, 0]): BufferGeometry {
  const x = w / 2, y = h / 2, z = d / 2;
  const faces = [
    quad([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]), quad([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]),
    quad([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]), quad([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]),
    quad([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]), quad([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]),
  ];
  return move(mergeGeometries(faces), at);
}

/** Square bar between two points. */
export function bar(from: Point3, to: Point3, thick: number): BufferGeometry {
  const a = new Vector3(...from), b = new Vector3(...to);
  const g = box(thick, thick, a.distanceTo(b));
  g.applyMatrix4(new Matrix4().lookAt(a, b, new Vector3(0, 1, 0)));
  return move(g, a.add(b).multiplyScalar(0.5).toArray());
}

function scaleUv(g: BufferGeometry, su: number, sv: number): BufferGeometry {
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return g;
}

/** Upright cylinder standing on y = `at`, UVs in metres. */
export function cylinder(rBottom: number, rTop: number, h: number, sides: number, at: Point3 = [0, 0, 0], open = false): BufferGeometry {
  const g = new CylinderGeometry(rTop, rBottom, h, sides, 1, open);
  return move(scaleUv(g, 2 * Math.PI * rBottom, h), [at[0], at[1] + h / 2, at[2]]);
}

/** Profile of [radius, height] points, bottom to top, UVs in metres. */
export function lathe(profile: [number, number][], sides: number): BufferGeometry {
  let length = 0, radius = 0;
  profile.forEach(([r, y], i) => {
    radius = Math.max(radius, r);
    if (i) length += Math.hypot(r - profile[i - 1][0], y - profile[i - 1][1]);
  });
  const g = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), sides);
  return scaleUv(g, 2 * Math.PI * radius, length);
}

/** Round tube through points, UVs in metres. `taper` scales the radius from start to end. */
export function tube(points: Point3[], radius: number, along = 12, sides = 6, taper = 1): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const g = new TubeGeometry(curve, along, radius, sides);
  if (taper !== 1) {
    const p = g.getAttribute("position"), v = new Vector3();
    for (let i = 0; i <= along; i++) {
      const centre = curve.getPointAt(i / along), k = 1 + (taper - 1) * (i / along);
      for (let j = 0; j <= sides; j++) {
        const index = i * (sides + 1) + j;
        v.fromBufferAttribute(p, index).sub(centre).multiplyScalar(k).add(centre);
        p.setXYZ(index, v.x, v.y, v.z);
      }
    }
  }
  return scaleUv(g, curve.getLength(), 2 * Math.PI * radius);
}

/** A cable hanging between two points. */
export function cable(from: Point3, to: Point3, sag: number, radius = 0.012): BufferGeometry {
  const points: Point3[] = [0, 0.25, 0.5, 0.75, 1].map((t) => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t),
    from[2] + (to[2] - from[2]) * t,
  ]);
  return tube(points, radius, 14, 3);
}

/** Side outline [z, y] pushed across `width` along X, with rounded edges. */
export function extrudeSide(outline: [number, number][], width: number, bevel = 0.03): BufferGeometry {
  const shape = new Shape(outline.map(([z, y]) => new Vector2(z, y)));
  const g = new ExtrudeGeometry(shape, {
    depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
    bevelOffset: -bevel, bevelSegments: 1, curveSegments: 4,
  });
  g.translate(0, 0, -(width - 2 * bevel) / 2);
  g.rotateY(-Math.PI / 2);
  g.deleteAttribute("uv");
  return g;
}
