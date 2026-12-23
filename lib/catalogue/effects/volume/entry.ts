import type { EffectEntry } from "../../types";

export const volume: EffectEntry = {
  id: "volume",
  description: "Louder or softer. Follow the hits of the kick with a negative amount to make room for it",
  params: {
    db: { min: -60, max: 12, default: 0, unit: "dB", live: true },
  },
  build: () => import("./build"),
};
