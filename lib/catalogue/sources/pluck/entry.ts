import type { SourceEntry } from "../../types";
import { volume } from "../shared";

export const pluck: SourceEntry = {
  id: "pluck",
  description: "A plucked string, any number of notes at once. Guitar, harp, banjo, koto",
  params: {
    dampening: { min: 500, max: 8000, default: 4000, unit: "Hz" },
    ring: { min: 0.5, max: 0.995, default: 0.95, about: "how long the string sounds" },
    volume,
  },
  build: () => import("./build"),
};
