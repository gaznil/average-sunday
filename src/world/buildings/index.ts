import { BufferAttribute, BufferGeometry, Group, Mesh } from "three/webgpu";
import type { Context, Part, SurfaceName } from "../../core/types.ts";
import type { Shell } from "./shells.ts";

const WALLS: SurfaceName[] = ["wallWhite", "wallGrey", "concrete"];

/** Everything seen of the buildings. The core already makes the shells solid; return colliders only for what is added. */
export function createBuildings(ctx: Context, shells: Shell[]): Part {
  const object = new Group();
  for (const shell of shells) {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(shell.geometry.positions, 3));
    g.setAttribute("uv", new BufferAttribute(shell.geometry.uvs, 2));
    g.computeVertexNormals();
    const mesh = new Mesh(g, ctx.look.surface(WALLS[shell.buildingId % 3]));
    mesh.castShadow = mesh.receiveShadow = true;
    object.add(mesh);
  }
  return { object };
}
