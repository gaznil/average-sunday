// Seasonal activation and shared festive colours for Caltex Christmas (Part 1).

export type StarColourName = "red" | "white" | "yellow" | "green";

/** RGB values in linear-ish sRGB used as base paper tint before interior bulb glow. */
export const STAR_COLOURS: Record<StarColourName, readonly [number, number, number]> = {
  red: [0.92, 0.14, 0.12],
  white: [0.98, 0.94, 0.84],
  yellow: [1.0, 0.78, 0.14],
  green: [0.14, 0.78, 0.28],
};

export const STAR_COLOUR_ORDER: readonly StarColourName[] = ["red", "white", "yellow", "green"];

/**
 * On by default from 1 December through 6 January (inclusive),
 * or whenever the URL carries `?festival=christmas`.
 * `?festival=off` (or `0`/`none`) forces it off for testing.
 */
export function isChristmasActive(
  now: Date = new Date(),
  search: string = typeof location !== "undefined" ? location.search : "",
): boolean {
  const param = new URLSearchParams(search).get("festival")?.toLowerCase();
  if (param === "off" || param === "0" || param === "none") return false;
  if (param === "christmas") return true;
  const month = now.getMonth(); // 0 = Jan, 11 = Dec
  const day = now.getDate();
  return month === 11 || (month === 0 && day <= 6);
}
