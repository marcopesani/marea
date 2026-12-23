import type { SourceEntry } from "../../types";
import { volume } from "../shared";

export const membrane: SourceEntry = {
  id: "membrane",
  description: "A drum skin whose pitch falls. Kicks (pitch 24 to 40), toms, deep hits",
  params: {
    drop: { min: 0, max: 0.5, default: 0.05, unit: "seconds", about: "how long the pitch falls" },
    octaves: { min: 0, max: 10, default: 5, about: "how far the pitch falls" },
    decay: { min: 0.02, max: 4, default: 0.35, unit: "seconds" },
    volume,
  },
  build: () => import("./build"),
};
