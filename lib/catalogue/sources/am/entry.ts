import type { SourceEntry } from "../../types";
import { envelope, volume } from "../shared";

export const am: SourceEntry = {
  id: "am",
  description: "AM synthesis, any number of notes at once. Soft organs, trembling and hollow sounds",
  params: {
    harmonicity: { min: 0.25, max: 12, default: 2 },
    ...envelope,
    volume,
  },
  build: () => import("./build"),
};
