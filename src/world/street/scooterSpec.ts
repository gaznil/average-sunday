import { Vector3 } from "three/webgpu";
import type { Point3 } from "./kit.ts";

// Metres in vehicle space. +Z forward, +X rider's left.
export const AXLE = { front: .63, rear: -.63, frontRadius: .233, rearRadius: .217 };
export const BASE = AXLE.front - AXLE.rear;
export const BOARD = .268;
export const SEAT = .765;
export const HIPS: Point3 = [0, SEAT + .105, -.35];
export const EYE = new Vector3(0, 1.465, -.38);
export const HEADSET = new Vector3(0, .9, .45);
export const AXIS = new Vector3(0, HEADSET.y - AXLE.frontRadius, HEADSET.z - AXLE.front).normalize();
export const GRIPS: [Point3, Point3] = [[.277, 1.018, .181], [-.277, 1.018, .181]];
export const ANKLES: Point3[] = [[.098, BOARD + .123, .046], [-.098, BOARD + .123, .046]];
export const DIAL = { at: new Vector3(0, 1.122, .237), tilt: .75, radius: .076 };
export const LAMPS = {
  front: [0, 1.034, .585] as Point3, rear: [0, .604, -.95] as Point3,
  indicators: (s: number): Point3[] => [[s * .138, .606, -.923], [s * .142, .746, .66]],
};
