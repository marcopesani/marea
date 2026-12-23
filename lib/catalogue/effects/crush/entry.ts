import type { EffectEntry } from "../../types";

export const crush: EffectEntry = {
  id: "crush",
  description: "Old computer sound with few bits",
  params: {
    bits: { min: 1, max: 12, default: 6 },
    mix: { min: 0, max: 1, default: 0.3, live: true, about: "0 is dry, 1 is only the effect" },
  },
  build: () => import("./build"),
};
