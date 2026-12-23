import type { Picture, Settings } from "../../types";

export default function draw(settings: Settings, { context, width, height }: Picture) {
  const count = Math.round(Number(settings.count));
  const sides = Math.round(Number(settings.sides));
  const radius = (Number(settings.size) * height) / 2;
  const ring = (Number(settings.ring) * height) / 2;
  const turn = (Number(settings.turn) * Math.PI) / 180;

  context.translate(Number(settings.x) * width, Number(settings.y) * height);
  context.rotate(turn);
  context.globalAlpha = Number(settings.opacity);
  context.beginPath();
  for (let i = 0; i < count; i++) {
    const place = (i / count) * 2 * Math.PI;
    for (let side = 0; side <= sides; side++) {
      const corner = place + (side / sides) * 2 * Math.PI;
      const x = Math.cos(place) * ring + Math.cos(corner) * radius;
      const y = Math.sin(place) * ring + Math.sin(corner) * radius;
      if (side === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
  }
  if (settings.fill === "full") {
    context.fillStyle = String(settings.color);
    context.fill();
  } else {
    context.strokeStyle = String(settings.color);
    context.lineWidth = Math.max(2, height / 200);
    context.stroke();
  }
}
