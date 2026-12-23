import type { SceneEntry } from "../../types";

export const sky: SceneEntry = {
  id: "sky",
  description: "The background, from one colour at the top to another at the bottom",
  params: {
    top: { color: "#1b1430" },
    bottom: { color: "#e8794a" },
    darkness: { min: 0, max: 1, default: 0, live: true },
  },
  build: () => import("./build"),
};
