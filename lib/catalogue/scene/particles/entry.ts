import type { SceneEntry } from "../../types";

export const particles: SceneEntry = {
  id: "particles",
  description: "Many small things in the air: rain, snow, stars, bubbles, sparks, dust",
  params: {
    color: { color: "#ffffff" },
    count: { min: 0, max: 400, default: 80 },
    size: { min: 0.5, max: 24, default: 2, live: true },
    length: { min: 1, max: 30, default: 1, about: "1 is a dot, 30 is a long line in the direction of movement" },
    speed: { min: 0, max: 4, default: 0.1 },
    direction: { min: 0, max: 360, default: 90, unit: "degrees", about: "0 is right, 90 is down" },
    opacity: { min: 0, max: 1, default: 0.8, live: true },
  },
  build: () => import("./build"),
};
