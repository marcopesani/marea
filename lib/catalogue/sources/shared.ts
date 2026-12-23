import type { Param } from "@/lib/core/entry";

/** Parameters that many sources have in common. */
export const envelope = {
  attack: { min: 0.001, max: 4, default: 0.01, unit: "seconds" },
  decay: { min: 0.01, max: 4, default: 0.2, unit: "seconds" },
  sustain: { min: 0, max: 1, default: 0.4 },
  release: { min: 0.01, max: 8, default: 0.4, unit: "seconds" },
} satisfies Record<string, Param>;

export const volume = { min: -40, max: 6, default: -10, unit: "dB" } satisfies Param;
