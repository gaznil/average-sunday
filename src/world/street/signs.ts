import { random } from "./kit.ts";

/** A printed flex hoarding: a photo-like picture on one side, small type, and years of weather. */
export function hoarding(title: string, lines: string[], ground: string, ink: string, seed: number) {
  return (g: CanvasRenderingContext2D, w: number, h: number) => {
    const rand = random(seed);
    const blob = (x: number, y: number, rx: number, ry: number, colour: string, edge = 0.6) => {
      g.save();
      g.translate(x, y);
      g.scale(rx, ry);
      const soft = g.createRadialGradient(-0.3, -0.3, 0, 0, 0, 1);
      soft.addColorStop(0, colour);
      soft.addColorStop(edge, colour);
      soft.addColorStop(1, `${colour}00`);
      g.fillStyle = soft;
      g.beginPath();
      g.arc(0, 0, 1, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };
    const shade = g.createLinearGradient(0, 0, w, h);
    shade.addColorStop(0, ground);
    shade.addColorStop(1, "#2a2426");
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);

    // The picture: an evening scene out of focus, two people in front of it.
    const left = w * rand(0.54, 0.6), wide = w - left;
    g.save();
    g.beginPath();
    g.moveTo(left + wide * 0.14, 0);
    g.lineTo(w, 0);
    g.lineTo(w, h);
    g.lineTo(left, h);
    g.clip();
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#9fb6c4");
    sky.addColorStop(0.55, "#d9c3a0");
    sky.addColorStop(1, "#5d5a45");
    g.fillStyle = sky;
    g.fillRect(left, 0, wide, h);
    for (let i = 0; i < 26; i++) blob(left + rand(0, wide), h * rand(0.45, 0.85), h * rand(0.06, 0.18), h * rand(0.05, 0.14), i % 2 ? "#56684a" : "#77775c", 0.2);
    for (const [at, size] of [[0.36, 1], [0.7, 0.82]]) {
      const x = left + wide * at, head = h * 0.12 * size, y = h * (0.98 - 0.56 * size);
      blob(x, h * 1.06, head * 2.5, head * 3.6, rand() < 0.5 ? "#e3ddd0" : "#6f8798", 0.85);
      blob(x, y + head * 1.1, head * 0.42, head * 0.6, "#8c5c41", 0.8);
      blob(x, y, head * 0.82, head, "#b07a58", 0.85);
      blob(x, y - head * 0.55, head * 0.95, head * 0.62, "#221a17", 0.75);
    }
    g.restore();

    g.textBaseline = "alphabetic";
    g.textAlign = "left";
    g.fillStyle = ink;
    g.fillRect(w * 0.045, h * 0.08, h * 0.09, h * 0.09);
    g.fillStyle = ground;
    g.fillRect(w * 0.045 + h * 0.025, h * 0.105, h * 0.04, h * 0.04);
    g.fillStyle = ink;
    g.font = `bold ${h * 0.08}px sans-serif`;
    g.fillText(title, w * 0.045 + h * 0.12, h * 0.155, w * 0.4);
    g.font = `bold ${h * 0.125}px sans-serif`;
    lines.forEach((line, i) => g.fillText(line, w * (0.05 + i * 0.015), h * (0.42 + i * 0.145), w * 0.47));
    g.font = `${h * 0.052}px sans-serif`;
    g.fillText("Ground floor, Sunday Complex", w * 0.05, h * 0.78, w * 0.42);
    g.fillText("Open all week, morning to night", w * 0.05, h * 0.85, w * 0.42);
    g.fillStyle = "#e0b64a";
    g.fillRect(0, h * 0.91, left * 0.98, h * 0.035);

    // Sun-faded streaks.
    for (let i = 0; i < 130; i++) {
      g.fillStyle = `rgba(${rand() < 0.5 ? "228,224,212" : "45,36,28"},${rand(0.03, 0.1)})`;
      g.fillRect(rand(0, w), rand(0, h * 0.6), rand(2, 11), rand(h * 0.1, h * 0.65));
    }
    // Flex sheets: uneven seams, a few patches, a tear showing the backing.
    for (const at of [0.23, 0.49, 0.77]) {
      const x = w * (at + rand(-0.03, 0.03));
      g.fillStyle = "rgba(20,16,14,0.28)";
      g.fillRect(x, 0, 2, h);
      g.fillStyle = "rgba(240,236,224,0.16)";
      g.fillRect(x + 2, 0, 3, h);
    }
    for (let i = 0; i < 4; i++) {
      g.fillStyle = `rgba(${i % 2 ? "225,215,196" : "50,40,34"},0.16)`;
      g.fillRect(rand(0, w * 0.9), rand(0, h * 0.8), rand(w * 0.04, w * 0.13), rand(h * 0.08, h * 0.2));
    }
    const tear = (x: number, y: number, size: number) => {
      g.fillStyle = "#55514b";
      g.beginPath();
      g.moveTo(x, y);
      for (let i = 0; i <= 8; i++) g.lineTo(x + (size * i) / 8 + rand(-6, 6), y + Math.sin((i / 8) * Math.PI) * size * rand(0.25, 0.6));
      g.lineTo(x + size, y);
      g.fill();
    };
    tear(w * rand(0.3, 0.45), 0, h * 0.2);
    tear(w * rand(0.02, 0.1), 0, h * 0.13);
  };
}
