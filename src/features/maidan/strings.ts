// Every string of lights in one drawing: thin ribbons that turn to the eye. The bulbs are worked out for each pixel, so they stay
// round points at any distance and never crawl: far away only every second, fourth or eighth bulb is drawn, a little brighter.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, NormalBlending } from "three/webgpu";
import { attribute, cameraPosition, cross, exp, float, floor, fract, max, mix, normalize, positionLocal, sin, smoothstep, varying, vec2, vec3, vec4 } from "three/tsl";
import { TREE } from "../../world/maidan/area.ts";
import { clock, GOLD, ICE, lit, pixel, through, wave, wind, type Node } from "./air.ts";
import type { Strand } from "./tree.ts";

/** Metres between two bulbs, and how far a bulb is lit up around. */
const GAP = 0.34, BULB = 0.034;

export function createStrings(strands: readonly Strand[]) {
  let segments = 0, metres = 0;
  for (const s of strands) segments += s.points.length - 1;
  const position = new Float32Array(segments * 12), along = new Float32Array(segments * 12), data = new Float32Array(segments * 16), index = new Uint32Array(segments * 6);
  let v = 0, q = 0;
  strands.forEach(({ points, kind, bright }, n) => {
    let run = (n * 7.31) % 50;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(d[0], d[1], d[2]);
      const first = v;
      for (const [end, s] of [[a, run], [b, run + long]] as const) for (const side of [-1, 1]) {
        position.set(end, v * 3);
        along.set(d, v * 3);
        data.set([side, s, kind + bright * 0.5, (n * 0.61803) % 1], v * 4);
        v++;
      }
      index.set([first, first + 1, first + 2, first + 2, first + 1, first + 3], q); q += 6;
      run += long; metres += long;
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(position, 3));
  g.setAttribute("aAlong", new BufferAttribute(along, 3));
  g.setAttribute("aData", new BufferAttribute(data, 4));
  g.setIndex(new BufferAttribute(index, 1));

  const aData: Node = attribute("aData", "vec4"), dir: Node = normalize(attribute("aAlong", "vec3") as Node);
  const p: Node = positionLocal, foot: Node = vec3(TREE.x, 0, TREE.z);
  const kindV: Node = floor(aData.z);
  // Free ends swing more than the branch they hang from.
  const loose: Node = smoothstep(1.5, 2, kindV).mul(smoothstep(2.5, 2.4, kindV)).mul(smoothstep(16, 4, p.y));
  const swing: Node = vec3(sin(clock.mul(1.1).add(aData.w.mul(40))).mul(0.16), 0, sin(clock.mul(0.9).add(aData.w.mul(23))).mul(0.14)).mul(loose);
  const at: Node = p.add(wind(p)).add(swing);
  const eye: Node = cameraPosition.sub(foot).sub(at), far: Node = eye.length();
  const sideways: Node = normalize(cross(dir, eye).add(vec3(1e-5, 0, 1e-5)));

  function buildMaterial(name: string, isNight: boolean) {
    const m = new MeshBasicNodeMaterial({ name });
    m.transparent = true; m.depthWrite = false; m.side = DoubleSide; m.fog = false;
    m.blending = isNight ? AdditiveBlending : NormalBlending;
    const half: Node = max(float(isNight ? 0.15 : 0.05), far.mul(pixel).mul(isNight ? 5.5 : 2));
    // Brought a little nearer to the eye, so that the bark it lies on does not cut the glow in half.
    m.positionNode = at.add(sideways.mul(aData.x).mul(half)).add(normalize(eye).mul(0.1));

    const s: Node = varying(aData.y), t: Node = varying(aData.x.mul(half)), seed: Node = varying(aData.w), kb: Node = varying(aData.z), rest: Node = varying(p), px: Node = varying(far.mul(pixel));
    const kind: Node = floor(kb.add(0.001)), bright: Node = kb.sub(kind).mul(2);
    // Metres along the string for one pixel, and across it.
    const ds: Node = max(vec2((s as Node).dFdx(), (s as Node).dFdy()).length(), px.mul(0.5)), dt: Node = max(vec2((t as Node).dFdx(), (t as Node).dFdy()).length(), 1e-5);
    const steps: Node = floor(max(ds.mul(3.4 / GAP).log2(), 0).add(0.999)), gap: Node = steps.exp2().mul(GAP);
    const which: Node = floor(s.div(gap).add(0.5)), off: Node = vec2(s.sub(which.mul(gap)).div(ds), t.div(dt)).length();
    const chance: Node = fract(sin(which.mul(gap).mul(12.9898).add(seed.mul(78.233))).mul(43758.5453));
    const radius: Node = max(float(BULB).div(px), 0.95);
    const core: Node = smoothstep(radius.add(0.75), radius.sub(0.6), off);
    if (isNight) {
      const glow: Node = exp(off.div(radius).mul(-0.75)).mul(0.2).add(exp(off.div(radius).mul(-0.27)).mul(0.035));
      const gold: Node = wave(rest);
      // Branches and trunk (kind === 3) are mostly warm, the dome and the curtains cool.
      const isTrunk: Node = smoothstep(2.4, 2.6, kind);
      const warm: Node = mix(mix(float(0.62), float(0.1), smoothstep(0.4, 0.6, kind)), float(0.94), isTrunk);
      const colour: Node = mix(ICE, GOLD, max(gold, smoothstep(warm.oneMinus(), warm.oneMinus().add(0.12), chance).mul(0.85)));
      const twinkle: Node = sin(clock.mul(chance.mul(2.4).add(0.8)).add(chance.mul(50))).mul(0.24).add(0.86);
      // Cascading meteor-drop pulses falling down the hanging curtains (kind === 2).
      const isCurtain: Node = smoothstep(1.5, 1.6, kind).mul(smoothstep(2.5, 2.4, kind));
      const fall: Node = smoothstep(0.82, 1, fract(s.mul(0.16).sub(clock.mul(0.36)).add(seed.mul(9)))).mul(isCurtain).mul(1.7).add(1);
      const trunkGlow: Node = isTrunk.mul(0.35).add(1);
      // A bulb smaller than a pixel gives less light; one that stands for eight gives more.
      const share: Node = float(BULB).div(px.mul(0.95)).min(1).pow(0.62).mul(steps.mul(0.32).exp2());
      m.colorNode = vec4(colour.mul(core.mul(4.2).add(glow.mul(2.6))).mul(twinkle).mul(fall).mul(trunkGlow).mul(share).mul(bright).mul(through(0.0011)).mul(lit), 1);
    } else {
      // By day: a dark cord with small clear bulbs that catch the sky.
      const cord: Node = smoothstep(0.012, 0.004, t.abs().sub(px.mul(0.4))).mul(0.75);
      m.colorNode = mix(vec3(0.02, 0.022, 0.02), vec3(0.6, 0.62, 0.6), core.mul(0.7));
      m.opacityNode = max(cord, core.mul(0.8)).mul(smoothstep(0.09, 0.02, px)).mul(lit.oneMinus());
    }
    return m;
  }

  const dayMesh = new Mesh(g, buildMaterial("Maidan strings day", false));
  dayMesh.name = "Maidan strings day";
  dayMesh.frustumCulled = true;
  dayMesh.renderOrder = 20;

  const nightMesh = new Mesh(g, buildMaterial("Maidan strings night", true));
  nightMesh.name = "Maidan strings night";
  nightMesh.frustumCulled = true;
  nightMesh.renderOrder = 20;
  nightMesh.visible = false;

  const mesh = new Group();
  mesh.name = "Maidan strings";
  mesh.position.set(TREE.x, 0, TREE.z);
  mesh.add(dayMesh, nightMesh);

  return {
    mesh,
    bulbs: Math.round(metres / GAP),
    triangles: segments * 2,
    setNight(night: number) {
      dayMesh.visible = night < 0.98;
      nightMesh.visible = night > 0.01;
    },
  };
}
