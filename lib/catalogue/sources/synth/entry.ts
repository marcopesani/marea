import type { SourceEntry } from "../../types";
import { envelope, volume } from "../shared";

export const synth: SourceEntry = {
  id: "synth",
  description: "One oscillator, any number of notes at once. Leads, chords, pads, simple basses",
  params: {
    wave: { options: ["sine", "triangle", "sawtooth", "square", "fatsawtooth", "fatsquare", "fattriangle", "pwm"], default: "triangle" },
    ...envelope,
    volume,
  },
  build: () => import("./build"),
};
