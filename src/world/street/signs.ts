import { random } from "./kit.ts";

/** A soft printed shape: centre and radius as fractions of the width and height. */
export interface Blot { x: number; y: number; r: number; colour: string }

/** A sun-faded flex hoarding: one colour over the whole face, big soft shapes, small type. */
export function hoarding(title: string, line: string, ground: string, blots: Blot[], seed: number) {
  return (g: CanvasRenderingContext2D, w: number, h: number) => {
    const rand = random(seed);
    g.fillStyle = ground;
    g.fillRect(0, 0, w, h);
    const soft = (x: number, y: number, r: number, colour: string, edge: number) => {
      const fade = g.createRadialGradient(x, y, 0, x, y, r);
      fade.addColorStop(0, colour);
      fade.addColorStop(edge, colour);
      fade.addColorStop(1, `${colour.slice(0, 7)}00`);
      g.fillStyle = fade;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    // Uneven fading of the whole sheet.
    for (let i = 0; i < 26; i++) soft(rand(0, w), rand(0, h), rand(h * 0.15, h * 0.5), i % 2 ? "#d8cfc022" : "#22181422", 0.1);
    for (const blot of blots) soft(blot.x * w, blot.y * h, blot.r * h, blot.colour, 0.7);

    g.fillStyle = "#efe8da";
    g.textBaseline = "alphabetic";
    g.textAlign = "left";
    g.font = `bold ${h * 0.075}px sans-serif`;
    g.fillText(title, w * 0.05, h * 0.84, w * 0.45);
    g.font = `${h * 0.045}px sans-serif`;
    g.fillText(line, w * 0.05, h * 0.92, w * 0.45);

    // Rain streaks, seams between sheets and a few patches.
    for (let i = 0; i < 180; i++) {
      g.fillStyle = `rgba(${rand() < 0.5 ? "228,224,212" : "45,36,28"},${rand(0.004, 0.014)})`;
      g.fillRect(rand(0, w), rand(-h * 0.1, h * 0.6), rand(2, 9), rand(h * 0.1, h * 0.7));
    }
    for (const at of [0.19, 0.41, 0.62, 0.81]) {
      const x = w * (at + rand(-0.03, 0.03));
      g.fillStyle = "rgba(20,16,14,0.2)";
      g.fillRect(x, 0, 2, h);
      g.fillStyle = "rgba(240,236,224,0.14)";
      g.fillRect(x + 2, 0, 3, h);
    }
    for (let i = 0; i < 4; i++) {
      g.fillStyle = `rgba(${i % 2 ? "225,215,196" : "50,40,34"},0.12)`;
      g.fillRect(rand(0, w * 0.9), rand(0, h * 0.8), rand(w * 0.04, w * 0.12), rand(h * 0.08, h * 0.2));
    }
  };
}
