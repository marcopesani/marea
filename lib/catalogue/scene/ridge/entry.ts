import type { SceneEntry } from "../../types";

export const ridge: SceneEntry = {
  id: "ridge",
  description: "A line of land or water across the picture, filled below: mountains, dunes, waves, a city. Use several for depth",
  params: {
    color: { color: "#2a1a3a" },
    y: { min: 0, max: 1, default: 0.7, live: true, about: "0 is the top, 1 is the bottom" },
    height: { min: 0, max: 0.6, default: 0.15, live: true },
    detail: { min: 1, max: 40, default: 6, about: "number of bumps" },
    form: { options: ["waves", "peaks", "blocks"], default: "peaks" },
    speed: { min: -2, max: 2, default: 0, about: "sideways movement" },
  },
  build: () => import("./build"),
};
