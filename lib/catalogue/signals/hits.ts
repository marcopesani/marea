import type { SignalEntry } from "../types";

export const hits: SignalEntry = {
  id: "hits",
  description: "Jumps to 1 at each note of a track, then falls back to 0",
  params: {
    from: { ref: "track" },
    sound: { text: "", about: "only this sound of the track, for example the kick; empty means all" },
    fall: { min: 0.05, max: 16, default: 0.5, unit: "beats", about: "how long it takes to fall" },
  },
  at: ({ from, sound, fall }, { sinceHit }) =>
    Math.max(0, 1 - sinceHit(String(from), String(sound)) / Number(fall)),
};
