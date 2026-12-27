import type { Feature } from "../../core/feature.ts";

export default {
  start({ traffic }) {
    return traffic.startCabins();
  },
} satisfies Feature;
