import type { Material, Matrix4, Object3D, PerspectiveCamera, Scene, Vector3, WebGPURenderer } from "three/webgpu";

export type TimeOfDay = "sunny" | "evening" | "overcast";

export interface Params {
  time: TimeOfDay;
  rain: boolean;
  /** A fixed camera spot from docs/CONVENTIONS.md, or null for walking. */
  cam: string | null;
}

/** Surface names. src/look/materials.ts owns how each one looks. */
export type SurfaceName =
  | "asphalt" | "marking" | "kerb" | "kerbDark" | "footpath" | "soil" | "grass"
  | "laterite" | "wallWhite" | "wallGrey" | "concrete" | "trimRed" | "roofTile"
  | "shutter" | "glass" | "metalYellow" | "metalDark" | "metalBlue" | "tarpBlue"
  | "paint" | "wood" | "bark" | "leaves" | "statue" | "wire" | "rubber" | "lampWarm"
  /** Soft dark patch under things that touch the ground. Use kit.ts `contact()`. */
  | "contact"
  /** Glass of a building, with a room behind it. */
  | "window"
  /** Warm light on the ground in front of an open shop. */
  | "spill";

/** Movement as the picture should show it. The core sets it each frame, before `render()`. */
export interface Motion {
  /** World matrix of the scooter under the player: it stays sharp. Null on foot. */
  bike: Matrix4 | null;
  /** 0 no motion blur, 1 like a film camera. */
  blur: number;
  /** Drops in front of the eyes, 0 to 1. */
  visor: number;
  /** Of the camera, m/s: falling rain slants with it. */
  velocity: Vector3;
}

export interface Look {
  motion: Motion;
  /** Shared material. Never clone it or change it. */
  surface(name: SurfaceName): Material;
  /** A painted sign: draw on a canvas, get a lit, slightly dirty material. */
  sign(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): Material;
  /** One warm lamp pool on the surfaces around `at`. Much cheaper than a real light, casts no shadow. */
  glow(at: Vector3, color: string, strength: number, reach: number): void;
  /** Prepares every material side by side. Call once, when the scene is complete and before the first frame. */
  prepare(): Promise<void>;
  /** The same for something that joins the scene later, while the game goes on. Add it to the scene when this is done. */
  late(object: Object3D): Promise<void>;
  /** Called once per frame before drawing. `focus` is where the shadows should be sharp. */
  update(dt: number, focus: Vector3): void;
  /** Draws the frame, including the full-screen pass. */
  render(): void;
  resize(width: number, height: number): void;
}

export interface Context {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGPURenderer;
  params: Params;
  look: Look;
}

/** Solid box for walking and camera collision. Metres, rotation about Y in radians. */
export interface Collider {
  center: [number, number, number];
  half: [number, number, number];
  yaw?: number;
}

/** Everything a builder hands to the core. */
export interface Part {
  object: Object3D;
  /** In the part's own space. The core moves them together with `object`. */
  colliders?: Collider[];
  /** Ground to walk on, in world metres: loose triangles by surface name. Only solid; drawing it is up to the part. */
  ground?: Partial<Record<SurfaceName, ArrayLike<number>>>;
  update?(dt: number, time: number): void;
}
