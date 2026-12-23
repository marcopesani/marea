import type { EffectEntry } from "../../types";

export const reverb: EffectEntry = {
  id: "reverb",
  description: "The space around the sound, from a small room to a cathedral",
  params: {
    seconds: { min: 0.2, max: 12, default: 2.5, unit: "seconds" },
    mix: { min: 0, max: 1, default: 0.3, live: true, about: "0 is dry, 1 is only the effect" },
  },
  build: () => import("./build"),
};
