import type { SignalEntry } from "../types";

const shapes: Record<string, (phase: number) => number> = {
  sine: (phase) => 0.5 - 0.5 * Math.cos(phase * 2 * Math.PI),
  up: (phase) => phase,
  down: (phase) => 1 - phase,
  square: (phase) => (phase < 0.5 ? 1 : 0),
};

export const wave: SignalEntry = {
  id: "wave",
  description: "Goes up and down in a steady rhythm",
  params: {
    beats: { min: 0.125, max: 256, default: 4, about: "length of one cycle" },
    shape: { options: Object.keys(shapes), default: "sine" },
  },
  at: ({ beats, shape }, { beat }) => shapes[String(shape)]((beat / Number(beats)) % 1),
};
