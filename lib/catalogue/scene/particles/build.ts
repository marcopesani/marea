import type { Picture, Settings } from "../../types";

const random = (seed: number) => {
  const value = Math.sin(seed * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
const wrap = (value: number) => value - Math.floor(value);

export default function draw(settings: Settings, { context, width, height, beat }: Picture) {
  const angle = (Number(settings.direction) * Math.PI) / 180;
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  const size = Number(settings.size);
  const tail = size * (Number(settings.length) - 1);
  context.strokeStyle = String(settings.color);
  context.globalAlpha = Number(settings.opacity);
  context.lineCap = "round";
  context.lineWidth = size;
  context.beginPath();
  for (let i = 0; i < Number(settings.count); i++) {
    const way = beat * Number(settings.speed) * (0.15 + 0.15 * random(i + 0.5));
    const x = wrap(random(i) + way * dx) * width;
    const y = wrap(random(i + 0.25) + way * dy) * height;
    context.moveTo(x, y);
    context.lineTo(x - tail * dx, y - tail * dy);
  }
  context.stroke();
}
