import type { EffectEntry } from "../../types";

export const drive: EffectEntry = {
  id: "drive",
  description: "Warm to dirty distortion",
  params: {
    amount: { min: 0, max: 1, default: 0.3 },
    mix: { min: 0, max: 1, default: 0.3, live: true, about: "0 is dry, 1 is only the effect" },
  },
  build: () => import("./build"),
};
