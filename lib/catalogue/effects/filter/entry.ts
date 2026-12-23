import type { EffectEntry } from "../../types";

export const filter: EffectEntry = {
  id: "filter",
  description: "Removes low, high or outer frequencies",
  params: {
    kind: { options: ["lowpass", "highpass", "bandpass", "notch"], default: "lowpass" },
    frequency: { min: 20, max: 18000, default: 1200, unit: "Hz", live: true },
    resonance: { min: 0, max: 20, default: 1, live: true },
  },
  build: () => import("./build"),
};
