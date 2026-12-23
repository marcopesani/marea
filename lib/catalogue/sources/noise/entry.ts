import type { SourceEntry } from "../../types";
import { envelope, volume } from "../shared";

export const noise: SourceEntry = {
  id: "noise",
  description: "Filtered noise, the pitch of the note is ignored. Snares, claps, shakers, wind, waves",
  params: {
    color: { options: ["white", "pink", "brown"], default: "white" },
    tone: { min: 60, max: 12000, default: 2000, unit: "Hz", about: "centre of the noise" },
    width: { min: 0.1, max: 12, default: 1, about: "high values give a narrow, whistling noise" },
    ...envelope,
    sustain: { ...envelope.sustain, default: 0 },
    volume,
  },
  build: () => import("./build"),
};
