// The east-side signal faces the north approach. The east service road joins that arm outside the circle.
export const approaches = ["north", "south", "west", "northwest"] as const;
export type Approach = typeof approaches[number];
export type Aspect = "red" | "amber" | "green";

export const GREEN = 9, AMBER = 3, ALL_RED = 1.5;
const MIN_GREEN = 3;
const WALK_ENTRY = 2;

export function createSignals() {
  let index = 0, elapsed = 0;
  let phase: "green" | "amber" | "red" | "walk" = "green";
  const available = () => phase === "walk" && elapsed < WALK_ENTRY;
  return {
    aspect(approach: Approach): Aspect {
      return approach === approaches[index] && (phase === "green" || phase === "amber") ? phase : "red";
    },
    get pedestrian(): Aspect { return available() ? "green" : phase === "walk" ? "amber" : "red"; },
    step(dt: number, demand: Readonly<Record<Approach, number>>, wanted: boolean, walking: boolean, empty: boolean) {
      elapsed += dt;
      if (phase === "green") {
        if (elapsed < GREEN && (elapsed < MIN_GREEN || demand[approaches[index]])) return;
        phase = "amber";
      } else if (phase === "amber") {
        if (elapsed < AMBER) return;
        phase = "red";
      } else if (phase === "red" && wanted && empty) {
        if (elapsed < ALL_RED) return;
        phase = "walk";
      } else {
        // A stopped player can hold up a crossing. Retry at the next intergreen.
        const clearance = phase === "red" && wanted ? 19 : ALL_RED;
        if (elapsed < (phase === "walk" ? WALK_ENTRY : clearance) || walking) return;
        let oldest = -1, selected = index;
        for (let distance = 1; distance <= approaches.length; distance++) {
          const next = (index + distance) % approaches.length;
          if (demand[approaches[next]] <= oldest) continue;
          oldest = demand[approaches[next]];
          selected = next;
        }
        index = selected;
        phase = "green";
      }
      elapsed = 0;
    },
  };
}
