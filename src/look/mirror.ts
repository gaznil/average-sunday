// The glass of a rear mirror. Drawing the street a second time would cost a third of the frame, so the glass works out what lies behind:
// the sky, a row of houses, and a road that really runs away under the wheels.
import { MeshBasicNodeMaterial } from "three/webgpu";
import { cameraPosition, float, floor, fract, hash, max, mix, normalWorld, positionWorld, sin, smoothstep, step, vec2, vec3 } from "three/tsl";

type Node = any;

export function rearView(): MeshBasicNodeMaterial {
  const made = new MeshBasicNodeMaterial();
  const look: Node = (positionWorld as any).sub(cameraPosition).normalize(), n: Node = (normalWorld as any).normalize();
  const r: Node = look.sub(n.mul(look.dot(n).mul(2))).normalize().toVar();
  const flat: Node = r.xz.div(max(r.xz.length(), 0.001));
  // Houses: heights change with the direction, and drift past as the rider moves on.
  const place: Node = flat.x.mul(9).add(flat.y.mul(7)).add((positionWorld as any).x.add((positionWorld as any).z).mul(0.045)), cell: Node = floor(place);
  const top: Node = (hash as any)(cell.add(500)).mul(0.17).add(0.05);
  const wall: Node = mix(vec3(0.3, 0.26, 0.21), vec3(0.075, 0.085, 0.06), (hash as any)(cell.add(900)));
  const windows: Node = step(0.55, fract(place.mul(4))).mul(step(0.5, fract(r.y.mul(26)))).mul(0.55).oneMinus();
  const sky: Node = mix(vec3(0.6, 0.53, 0.45), vec3(0.17, 0.2, 0.26), smoothstep(0, 0.55, r.y.add(sin(flat.x.mul(11).add(r.y.mul(19))).mul(0.05))));
  const above: Node = mix(wall.mul(windows), sky, smoothstep(top.sub(0.008), top.add(0.008), r.y));
  // The ground, where the reflected line of sight meets it.
  const far: Node = float(1.25).div(max(r.y.negate(), 0.012)), spot: Node = (positionWorld as any).xz.add(vec2(r.x, r.z).mul(far));
  const grain: Node = sin(spot.x.mul(1.7)).mul(sin(spot.y.mul(1.3))).mul(0.5).add(0.5);
  const road: Node = mix(vec3(0.045, 0.047, 0.052), vec3(0.15, 0.135, 0.125), grain.mul(0.6)).toVar();
  const ground: Node = mix(road, vec3(0.3, 0.26, 0.22), smoothstep(14, 95, far));
  made.colorNode = mix(ground, above, smoothstep(-0.006, 0.006, r.y)).mul(0.85);
  return made;
}
