import type { SignalEntry } from "../types";

export const steps: SignalEntry = {
  id: "steps",
  description:
    "A list of values, one after the other, then again from the start. Long steps make the form of a song: intro, build, break, drop",
  params: {
    values: { list: { min: 0, max: 1 }, default: [0, 1] },
    beats: { min: 0.125, max: 64, default: 1, about: "length of one step" },
    glide: { options: ["no", "yes"], default: "no", about: "yes moves smoothly to the next value" },
  },
  at({ values, beats, glide }, { beat }) {
    const list = values as number[];
    const position = (beat / Number(beats)) % list.length;
    const index = Math.floor(position);
    if (glide === "no") return list[index];
    const next = list[(index + 1) % list.length];
    return list[index] + (next - list[index]) * (position - index);
  },
};
