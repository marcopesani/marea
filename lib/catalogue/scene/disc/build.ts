import type { Picture, Settings } from "../../types";

export default function draw(settings: Settings, { context, width, height }: Picture) {
  const x = Number(settings.x) * width;
  const y = Number(settings.y) * height;
  const radius = (Number(settings.size) * height) / 2;
  const stripes = Math.round(Number(settings.stripes));

  context.shadowColor = String(settings.color);
  context.shadowBlur = Number(settings.glow) * height * 0.4;
  context.fillStyle = String(settings.color);
  context.beginPath();
  // The cuts are left out of the shape, so whatever is behind them stays visible.
  const bands = stripes + 1;
  for (let i = 0; i < bands; i++) {
    const top = i === 0 ? -1 : i / bands;
    const bottom = (i + (stripes ? 0.65 : 1)) / bands;
    context.moveTo(x, y);
    context.arc(x, y, radius, Math.asin(top), Math.asin(bottom));
    context.arc(x, y, radius, Math.PI - Math.asin(bottom), Math.PI - Math.asin(top));
    context.closePath();
  }
  context.fill();
}
