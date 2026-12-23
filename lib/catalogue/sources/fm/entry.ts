import type { SourceEntry } from "../../types";
import { envelope, volume } from "../shared";

export const fm: SourceEntry = {
  id: "fm",
  description: "FM synthesis, any number of notes at once. Bells, electric pianos, glass, metal basses",
  params: {
    harmonicity: { min: 0.25, max: 12, default: 2, about: "ratio of the second oscillator; whole numbers sound tuned" },
    brightness: { min: 0, max: 40, default: 6, about: "modulation index" },
    ...envelope,
    volume,
  },
  build: () => import("./build"),
};
