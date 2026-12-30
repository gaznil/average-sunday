import { random } from "../street/kit.ts";
import { TERMINAL } from "./terminalLayout.ts";

export const CINEMA = { osmId: 532712402, name: "NS" };

const films = [
  { title: ["THE LAST", "FERRY"], top: "#173f4d", sky: "#8b9d81", land: "#152f38", light: "#f9df9d" },
  { title: ["SUNDAY", "IN JULY"], top: "#833531", sky: "#e99a51", land: "#372f26", light: "#ffe2a4" },
  { title: ["AFTER THE", "RAIN"], top: "#28374f", sky: "#7c758e", land: "#181e36", light: "#e4c6e7" },
];

export const PLACE_ART = [
  "ferry", "sunday", "rain", "cinema", "terminal", "tickets", "bay1", "bay2", "showroom", "library", "sideAdvert",
  "shutterTea", "shutterCycles",
] as const;
export type PlaceArt = typeof PLACE_ART[number];

export function paintPlaceArt(g: CanvasRenderingContext2D, kind: PlaceArt, w: number, h: number) {
  const i = PLACE_ART.indexOf(kind);
  const film = films[i];
  const rand = random(1130 + i);
  g.textAlign = "center";
  if (kind === "shutterTea" || kind === "shutterCycles") {
    const tea = kind === "shutterTea";
    g.fillStyle = tea ? "#804637" : "#365e64";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#e4c387";
    g.textBaseline = "middle";
    g.font = `800 ${h * 0.49}px "Barlow Condensed", sans-serif`;
    g.fillText(tea ? "HILL TEA" : "CYCLE REPAIR", w / 2, h / 2, w * 0.87);
    for (let y = 5; y < h; y += 6) {
      g.fillStyle = "#251d2450";
      g.fillRect(0, y, w, 1);
      g.fillStyle = "#efdca32b";
      g.fillRect(rand(0, w * 0.8), y + 1, rand(10, w * 0.2), 1);
    }
    return;
  }
  if (kind === "sideAdvert") {
    // Hand-painted Kerala building-side wall advert (sun-faded mural with Malayalam & English).
    g.fillStyle = "#e3d2a8";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#7c2620";
    g.fillRect(6, 6, w - 12, h - 12);
    g.fillStyle = "#eedcb0";
    g.fillRect(11, 11, w - 22, h - 22);
    g.fillStyle = "#1d4f8a";
    g.fillRect(11, 11, w - 22, h * 0.28);
    g.fillStyle = "#f4d88c";
    g.textBaseline = "middle";
    g.font = `800 ${h * 0.17}px "Barlow Condensed", sans-serif`;
    g.fillText("MALABAR LOOMS", w / 2, 11 + h * 0.145, w - 34);
    g.fillStyle = "#8a2420";
    g.font = `800 ${h * 0.22}px "Baloo Chettan 2", sans-serif`;
    g.fillText("മലബാർ സിൽക്സ്", w / 2, h * 0.56, w - 34);
    g.fillStyle = "#2b3d38";
    g.font = `700 ${h * 0.11}px "Barlow Condensed", sans-serif`;
    g.fillText("SAREES  •  MUNDUS  •  CALTEX JUNCTION", w / 2, h * 0.80, w - 34);
    // Rain streaks & weathered plaster flecks
    for (let k = 0; k < 140; k++) {
      g.fillStyle = k % 2 ? "#3d332624" : "#f2e6c828";
      g.fillRect(rand(4, w - 8), rand(4, h - 8), rand(1, 4), rand(2, 14));
    }
    return;
  }
  if (kind === "showroom" || kind === "library") {
    const electronics = kind === "showroom";
    g.fillStyle = electronics ? "#a6b6ae" : "#bdb18c";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#474745";
    g.fillRect(0, h * 0.78, w, h * 0.22);
    g.fillStyle = "#f1dfb7";
    g.fillRect(w * 0.08, h * 0.12, w * 0.84, h * 0.035);
    if (electronics) {
      for (let j = 0; j < 3; j++) {
        const x = w * (0.065 + 0.294 * j), y = h * (0.35 + 0.04 * (j % 2));
        const screen = g.createLinearGradient(x, y, x + w * 0.2, y + h * 0.3);
        screen.addColorStop(0, ["#173c56", "#483657", "#2d5b55"][j]);
        screen.addColorStop(1, ["#65969c", "#a96d62", "#97a16b"][j]);
        g.fillStyle = "#293033";
        g.fillRect(x, y, w * 0.28, h * 0.36);
        g.fillStyle = screen;
        g.fillRect(x + 2, y + 2, w * 0.28 - 4, h * 0.36 - 5);
        g.fillStyle = "#37424b";
        g.fillRect(x + w * 0.105, y + h * 0.355, w * 0.07, h * 0.115);
      }
      g.fillStyle = "#ae915e";
      g.fillRect(w * 0.025, h * 0.81, w * 0.95, h * 0.07);
    } else {
      const covers = ["#758d85", "#894e40", "#b7a05b", "#725445", "#536974"];
      for (let row = 0; row < 2; row++) {
        const low = h * (0.49 + 0.30 * row);
        g.fillStyle = "#594535";
        g.fillRect(w * 0.11, low - h * 0.23, w * 0.78, h * 0.27);
        for (let x = w * 0.14; x < w * 0.86; x += w * 0.045) {
          const bh = rand(h * 0.11, h * 0.21);
          g.fillStyle = covers[Math.floor(rand(0, covers.length))];
          g.fillRect(x, low - bh, rand(w * 0.024, w * 0.042), bh);
        }
      }
    }
    g.fillStyle = "#363b35";
    g.fillRect(0, 0, w, h * 0.08);
    return;
  }
  if (film) {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.85);
    sky.addColorStop(0, film.top);
    sky.addColorStop(0.75, film.sky);
    sky.addColorStop(1, film.land);
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = film.light;
    g.beginPath();
    g.arc(w * (i === 1 ? 0.32 : 0.69), h * 0.37, w * (i === 1 ? 0.25 : 0.17), 0, 2 * Math.PI);
    g.fill();
    g.fillStyle = film.land;
    g.beginPath();
    g.moveTo(0, h * 0.51);
    for (let x = 0; x <= w; x += 3) g.lineTo(x, h * (0.49 + 0.043 * Math.sin(x / 33) + rand(0, 0.018)));
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.fill();
    g.save();
    g.scale(w / 144, h / 220);
    if (i === 0) {
      g.fillStyle = "#111f2c";
      g.beginPath();
      g.moveTo(33, 113);
      g.lineTo(119, 109);
      g.lineTo(106, 123);
      g.lineTo(48, 123);
      g.fill();
      g.fillRect(57, 104, 39, 9);
      g.fillRect(68, 99, 16, 6);
      g.fillStyle = film.light;
      for (let x = 62; x < 95; x += 7) g.fillRect(x, 106, 3, 3);
    } else {
      for (let j = 0; j < (i === 1 ? 2 : 1); j++) {
        const x = 54 + j * 31, y = 83 + j * 6;
        g.fillStyle = "#1f2028";
        g.beginPath();
        g.arc(x, y, 6, 0, 2 * Math.PI);
        g.fill();
        g.fillRect(x - 6, y + 5, 12, 29);
        g.fillRect(x - 5, y + 30, 4, 14);
        g.fillRect(x + 1, y + 30, 4, 14);
        if (i === 2) {
          g.beginPath();
          g.arc(x, y - 8, 21, Math.PI, 2 * Math.PI);
          g.fill();
        }
      }
    }
    g.restore();
    g.fillStyle = film.light;
    g.font = `700 ${h * 0.082}px Georgia, serif`;
    film.title.forEach((line, j) => g.fillText(line, w / 2, h * (0.69 + j * 0.087), w * 0.88));
    g.font = `bold ${h * 0.026}px sans-serif`;
    g.fillText("A FILM  •  NOW SHOWING", w / 2, h * 0.897);
    g.strokeStyle = film.light + "75";
    g.strokeRect(w * 0.055, h * 0.038, w * 0.89, h * 0.924);
  } else {
    const cinema = kind === "cinema";
    const terminal = kind === "terminal";
    const ground = cinema ? "#6e3026" : terminal ? "#862f29" : "#dfc79b";
    g.fillStyle = ground;
    g.fillRect(0, 0, w, h);
    g.fillStyle = cinema || terminal ? "#f3daa1" : "#512c24";
    g.fillRect(0, 9, w, 3);
    g.fillRect(0, h - 12, w, 3);
    const label = cinema ? CINEMA.name : terminal ? TERMINAL.name : kind === "tickets" ? "TICKETS" : `BAY ${kind.at(-1)}`;
    g.font = cinema ? `900 ${h * 0.86}px Georgia, serif` : `700 ${h * 0.63}px "Barlow Condensed", sans-serif`;
    g.textBaseline = "middle";
    if (cinema) {
      g.fillStyle = "#392525";
      g.fillText(label, w * 0.5 + 4, h * 0.5 + 4, w * 0.76);
      g.fillStyle = "#f3daa1";
    }
    g.fillText(label, w * 0.5, h * 0.5, w * 0.92);
  }
  for (let k = 0; k < 350; k++) {
    g.fillStyle = k % 2 ? "#f9e4bd20" : "#32201325";
    g.fillRect(rand(5, w - 5), rand(6, h - 6), rand(0.5, 3), rand(0.5, 3.8));
  }
}
