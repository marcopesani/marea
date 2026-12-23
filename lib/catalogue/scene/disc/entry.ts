import type { SceneEntry } from "../../types";

export const disc: SceneEntry = {
  id: "disc",
  description: "A flat circle with a glow: sun, moon, planet, eye, lamp",
  params: {
    color: { color: "#ffd27a" },
    x: { min: -0.2, max: 1.2, default: 0.5, live: true, about: "0 is left, 1 is right" },
    y: { min: -0.2, max: 1.2, default: 0.45, live: true, about: "0 is the top, 1 is the bottom" },
    size: { min: 0, max: 1, default: 0.25, live: true },
    glow: { min: 0, max: 1, default: 0.3, live: true },
    stripes: { min: 0, max: 12, default: 0, about: "dark cuts, as in a retro sun" },
  },
  build: () => import("./build"),
};
