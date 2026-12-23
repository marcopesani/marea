import type { EffectEntry } from "../../types";

export const pan: EffectEntry = {
  id: "pan",
  description: "Left (-1) to right (1)",
  params: {
    position: { min: -1, max: 1, default: 0, live: true },
  },
  build: () => import("./build"),
};
