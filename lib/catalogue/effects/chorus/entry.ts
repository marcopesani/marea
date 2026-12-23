import type { EffectEntry } from "../../types";

export const chorus: EffectEntry = {
  id: "chorus",
  description: "Several slightly different copies: wide, wet, dreamy",
  params: {
    speed: { min: 0.05, max: 8, default: 0.8, unit: "Hz" },
    depth: { min: 0, max: 1, default: 0.6 },
    mix: { min: 0, max: 1, default: 0.3, live: true, about: "0 is dry, 1 is only the effect" },
  },
  build: () => import("./build"),
};
