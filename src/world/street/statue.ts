import { BufferAttribute, BufferGeometry, Matrix4 } from "three/webgpu";
import { Batch, tube } from "./kit.ts";
import type { Point3 } from "./kit.ts";
import * as shape from "./statueShape.ts";

const HEIGHT = 2.4;

function bytes(text: string): ArrayBuffer {
  const raw = atob(text), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}

/**
 * An old man walking, one forearm and both shins bare, a shawl over the other shoulder.
 * Sculpted by tools/statue/sculpt.py. 2.4 m tall, faces +Z, feet at y = 0.
 */
export function addStatue(batch: Batch, place: Matrix4): void {
  const scale = HEIGHT / shape.high[1];
  const packed = new Uint16Array(bytes(shape.place)), turned = new Int8Array(bytes(shape.normal)), dirt = new Uint8Array(bytes(shape.shade));
  const count = dirt.length;
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = new Float32Array(count * 2), color = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      position[i * 3 + k] = (shape.low[k] + (packed[i * 3 + k] / 65535) * (shape.high[k] - shape.low[k])) * scale;
      normal[i * 3 + k] = turned[i * 3 + k] / 127;
      color[i * 3 + k] = dirt[i] / 100;
    }
    uv[i * 2] = position[i * 3] + position[i * 3 + 2];
    uv[i * 2 + 1] = position[i * 3 + 1];
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(position, 3));
  g.setAttribute("normal", new BufferAttribute(normal, 3));
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setAttribute("color", new BufferAttribute(color, 3));
  g.setIndex(new BufferAttribute(new Uint16Array(bytes(shape.index)), 1));
  batch.add("statue", g, 1, place);

  // Round wire spectacles, too thin for the sculpt.
  const at = (x: number, y: number, z: number): Point3 => [x * scale, y * scale, z * scale];
  for (const side of [-1, 1]) {
    const rim = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return at(side * 0.033 + Math.cos(a) * 0.023, 1.655 + Math.sin(a) * 0.023, 0.279 - Math.abs(Math.cos(a)) * 0.002);
    });
    batch.add("statue", tube(rim, 0.004, 16, 4), 1, place);
    batch.add("statue", tube([at(side * 0.056, 1.658, 0.277), at(side * 0.074, 1.655, 0.2), at(side * 0.08, 1.65, 0.13)], 0.004, 4, 4), 1, place);
  }
  batch.add("statue", tube([at(-0.01, 1.66, 0.279), at(0.01, 1.66, 0.279)], 0.004, 1, 4), 1, place);
}
