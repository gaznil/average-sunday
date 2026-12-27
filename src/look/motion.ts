// What speed does to the picture: things smear by how far they moved on the screen, and drops sit on the visor.
import { CanvasTexture, Matrix4, NoColorSpace, Quaternion, RepeatWrapping, Vector3, type PerspectiveCamera } from "three/webgpu";
import { Fn, If, Loop, abs, float, fract, interleavedGradientNoise, min, mix, screenCoordinate, select, smoothstep, step, texture, time, uniform, uv, vec2, vec3, vec4 } from "three/tsl";
import type { Motion } from "../core/types.ts";

type Node = any;

/** Exposure time of the imagined film camera, in seconds, the longest smear as a share of the picture, and how much of it a turn of the head may cause: eyes follow a bend. */
const SHUTTER = 0.03, LONGEST = 0.075, TURNING = 0.35;
const TAPS = 5;

/** Drops as little lenses: red and green bend the view, blue is the dark rim, alpha says when in its life each one is. */
function dropTexture(): CanvasTexture {
  const size = 512, canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!, image = g.createImageData(size, size), data = image.data;
  for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = 128; data[i + 2] = 0; data[i + 3] = 255; }
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 62; n++) {
    const r = 2.5 + random() ** 3 * 9, x0 = random() * size, y0 = random() * size, long = 1 + random() * 0.5, life = 40 + random() * 210;
    for (let y = -Math.ceil(r * long); y <= r * long; y++) for (let x = -Math.ceil(r); x <= r; x++) {
      const dx = x / r, dy = y / (r * long), d = Math.hypot(dx, dy);
      if (d >= 1) continue;
      const i = ((((y0 + y) | 0) + size) % size * size + (((x0 + x) | 0) + size) % size) * 4, bend = d * 118 * Math.min(1, (1 - d) * 5);
      data[i] = 128 + (dx / (d || 1)) * bend;
      data[i + 1] = 128 + (dy / (d || 1)) * bend;
      data[i + 2] = 60 + 195 * d ** 4 * Math.min(1, (1 - d) * 5);
      data[i + 3] = life;
    }
  }
  g.putImageData(image, 0, 0);
  const made = new CanvasTexture(canvas);
  made.wrapS = made.wrapT = RepeatWrapping;
  made.colorSpace = NoColorSpace;
  // Its alpha is data, not transparency.
  made.premultiplyAlpha = false;
  return made;
}

export function createMotion(camera: PerspectiveCamera, picture: Node, depth: Node) {
  const back = uniform(new Matrix4()), toBike = uniform(new Matrix4()), strength = uniform(0), riding = uniform(0), visor = uniform(0), shape = uniform(1.78);
  const state: Motion = { bike: null, blur: 0, visor: 0, velocity: new Vector3() };
  const drops = dropTexture();

  const node: Node = (Fn as any)(() => {
    const here: Node = uv().toVar();
    const shade: Node = float(1).toVar();
    If(visor.greaterThan(0.01), () => {
      {
        const scale = 1.75, rate = 0.1;
        const drop: Node = texture(drops, uv().mul(vec2(shape, 1)).mul(scale)).toVar();
        const there: Node = step(0.1, drop.b);
        // Each drop lands at its own moment, stays, and is blown off.
        const life: Node = fract(time.mul(rate).add(drop.a.mul(5)));
        const now: Node = there.mul(smoothstep(0, 0.02, life)).mul(smoothstep(visor, visor.mul(0.8), life)).toVar();
        here.addAssign(drop.rg.sub(0.5).mul(vec2(-0.035, -0.055)).mul(now));
        shade.mulAssign(drop.b.mul(now).mul(0.26).oneMinus());
      }
    });
    const clip = (at: Node): Node => vec4(at.x.mul(2).sub(1), at.y.oneMinus().mul(2).sub(1), depth.sample(at).r, 1);
    /** 1 on the scooter and its rider: they move with the camera and stay sharp. */
    const own = (c: Node): Node => {
      const p: Node = toBike.mul(c), q: Node = p.xyz.div(p.w).toVar();
      return select(abs(q.x).lessThan(0.66).and(q.y.greaterThan(0.045)).and(q.y.lessThan(2.1)).and(abs(q.z).lessThan(1.12)), riding, float(0));
    };
    const spot: Node = clip(here).toVar(), nearest: Node = spot.z.mul(1.5).add(0.0004).toVar();
    const before: Node = back.mul(spot).toVar();
    const was: Node = vec2(before.x.div(before.w).mul(0.5).add(0.5), before.y.div(before.w).mul(-0.5).add(0.5));
    const move: Node = here.sub(was).mul(strength).mul(own(spot).oneMinus()).toVar();
    const length: Node = move.mul(vec2(shape, 1)).length().toVar();
    move.mulAssign(min(float(1), float(LONGEST).div(length.max(1e-5))));
    const clean: Node = picture.sample(here).rgb.toVar();
    const result: Node = clean.toVar();
    If(length.greaterThan(0.0012), () => {
      const sum: Node = vec3(0).toVar(), weight: Node = float(0).toVar();
      const start: Node = (interleavedGradientNoise as any)(screenCoordinate.xy);
      (Loop as any)(TAPS, ({ i }: { i: Node }) => {
        const at: Node = here.add(move.mul(float(i).add(start).div(TAPS).sub(0.5))).clamp(0.001, 0.999).toVar();
        // Something clearly nearer, such as the handlebar, must not smear into the street behind it. Near is 1 in this depth.
        const w: Node = step(depth.sample(at).r, nearest).toVar();
        // One lamp must not draw a white bar across the street.
        sum.addAssign(picture.sample(at).rgb.min(vec3(4)).mul(w));
        weight.addAssign(w);
      });
      result.assign(mix(clean, sum.div(weight.max(0.001)), step(0.5, weight)));
    });
    return vec4(result.mul(shade), 1);
  })();

  const now = new Matrix4(), last = new Matrix4(), inverse = new Matrix4(), bike = new Matrix4(), place = new Vector3();
  const view = new Matrix4(), one = new Vector3(1, 1, 1), before = new Quaternion(), half = new Quaternion();
  let fresh = true;
  return {
    node, state,
    /** After the camera has its final place for this frame. */
    update(dt: number) {
      camera.updateMatrixWorld();
      now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      inverse.copy(now).invert();
      // A cut or a jump is not a movement.
      const jumped = fresh || place.distanceTo(camera.position) > 2.5;
      last.multiplyMatrices(camera.projectionMatrix, view.compose(place, half.copy(camera.quaternion).slerp(before, TURNING), one).invert());
      back.value.multiplyMatrices(last, inverse);
      strength.value = jumped ? 0 : state.blur * Math.min(1.5, SHUTTER / Math.max(dt, 0.004));
      riding.value = state.bike ? 1 : 0;
      if (state.bike) toBike.value.multiplyMatrices(bike.copy(state.bike).invert(), inverse);
      visor.value = state.visor;
      shape.value = camera.aspect;
      before.copy(camera.quaternion);
      place.copy(camera.position);
      fresh = false;
    },
  };
}
