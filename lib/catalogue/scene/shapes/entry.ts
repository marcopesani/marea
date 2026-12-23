import type { SceneEntry } from "../../types";

export const shapes: SceneEntry = {
  id: "shapes",
  description: "Regular polygons, one or many in a ring: crystals, tunnels, petals, abstract signs",
  params: {
    color: { color: "#7ad0ff" },
    sides: { min: 3, max: 12, default: 6 },
    count: { min: 1, max: 24, default: 1 },
    x: { min: 0, max: 1, default: 0.5, live: true },
    y: { min: 0, max: 1, default: 0.5, live: true },
    size: { min: 0, max: 1, default: 0.15, live: true },
    ring: { min: 0, max: 1, default: 0, live: true, about: "distance from the centre" },
    turn: { min: 0, max: 360, default: 0, unit: "degrees", live: true },
    fill: { options: ["line", "full"], default: "line" },
    opacity: { min: 0, max: 1, default: 0.8, live: true },
  },
  build: () => import("./build"),
};
