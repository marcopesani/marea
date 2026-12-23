import type { SourceEntry } from "../../types";
import { envelope, volume } from "../shared";

export const mono: SourceEntry = {
  id: "mono",
  description: "One oscillator through its own filter, one note at a time. Acid lines, strong basses, leads that slide",
  params: {
    wave: { options: ["sawtooth", "square", "triangle", "sine", "fatsawtooth", "pwm"], default: "sawtooth" },
    cutoff: { min: 40, max: 6000, default: 300, unit: "Hz" },
    octaves: { min: 0, max: 7, default: 3, about: "how far the filter opens on each note" },
    resonance: { min: 0, max: 20, default: 2 },
    filterDecay: { min: 0.01, max: 4, default: 0.2, unit: "seconds" },
    slide: { min: 0, max: 0.5, default: 0, unit: "seconds" },
    ...envelope,
    volume,
  },
  build: () => import("./build"),
};
