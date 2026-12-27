import type { Camera, Material, Object3D, Scene, Vector3, WebGPURenderer } from "three/webgpu";

export type TimeOfDay = "evening" | "overcast";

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
  | "contact";

export interface Look {
  /** Shared material. Never clone it or change it. */
  surface(name: SurfaceName): Material;
  /** A painted sign: draw on a canvas, get a lit, slightly dirty material. */
  sign(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): Material;
  /** One warm lamp pool on the surfaces around `at`. Much cheaper than a real light, casts no shadow. */
  glow(at: Vector3, color: string, strength: number, reach: number): void;
  /** Prepares every material side by side. Call once, when the scene is complete and before the first frame. */
  prepare(): Promise<void>;
  /** Called once per frame before drawing. `focus` is where the shadows should be sharp. */
  update(dt: number, focus: Vector3): void;
  /** Draws the frame, including the full-screen pass. */
  render(): void;
  resize(width: number, height: number): void;
}

export interface Context {
  scene: Scene;
  camera: Camera;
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
  update?(dt: number, time: number): void;
}
