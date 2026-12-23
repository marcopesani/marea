import type { SourceEntry } from "../../types";
import { volume } from "../shared";

export const metal: SourceEntry = {
  id: "metal",
  description: "Metal noise. Hats, cymbals, cowbells, industrial hits",
  params: {
    decay: { min: 0.01, max: 4, default: 0.08, unit: "seconds" },
    harmonicity: { min: 0.1, max: 12, default: 5.1 },
    brightness: { min: 1, max: 60, default: 32, about: "modulation index" },
    tone: { min: 200, max: 10000, default: 4000, unit: "Hz", about: "removes what is below" },
    volume: { ...volume, default: -22 },
  },
  build: () => import("./build"),
};
