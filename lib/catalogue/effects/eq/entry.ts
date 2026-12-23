import type { EffectEntry } from "../../types";

export const eq: EffectEntry = {
  id: "eq",
  description: "Three tone controls",
  params: {
    low: { min: -30, max: 12, default: 0, unit: "dB", live: true },
    mid: { min: -30, max: 12, default: 0, unit: "dB", live: true },
    high: { min: -30, max: 12, default: 0, unit: "dB", live: true },
  },
  build: () => import("./build"),
};
