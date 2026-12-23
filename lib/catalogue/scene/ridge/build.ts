import type { Picture, Settings } from "../../types";

const forms: Record<string, (x: number) => number> = {
  waves: (x) => 0.5 + 0.3 * Math.sin(x) + 0.2 * Math.sin(x * 2.3 + 1),
  peaks: (x) => 0.65 * fold(x / 3) + 0.35 * fold(x * 0.77 + 0.4),
  blocks: (x) => random(Math.floor(x * 1.5)),
};

/** A zigzag between 0 and 1. */
const fold = (x: number) => Math.abs((((x % 2) + 2) % 2) - 1);

const random = (seed: number) => {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
};

export default function draw(settings: Settings, { context, width, height, beat }: Picture) {
  const form = forms[settings.form];
  const base = Number(settings.y) * height;
  const step = Math.max(2, width / 300);
  context.fillStyle = String(settings.color);
  context.beginPath();
  context.moveTo(0, height);
  for (let x = 0; x <= width + step; x += step) {
    const place = (x / width) * Number(settings.detail) * Math.PI + beat * Number(settings.speed);
    context.lineTo(x, base - form(place) * Number(settings.height) * height);
  }
  context.lineTo(width, height);
  context.fill();
}
