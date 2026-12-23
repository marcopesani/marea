import type { EffectEntry } from "../../types";

export const echo: EffectEntry = {
  id: "echo",
  description: "Repeats the sound, softer each time",
  params: {
    time: { min: 0.125, max: 4, default: 0.75, unit: "beats" },
    feedback: { min: 0, max: 0.9, default: 0.35, live: true },
    mix: { min: 0, max: 1, default: 0.3, live: true, about: "0 is dry, 1 is only the effect" },
  },
  build: () => import("./build"),
};
