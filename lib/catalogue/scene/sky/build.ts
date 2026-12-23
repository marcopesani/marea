import type { Picture, Settings } from "../../types";

export default function draw(settings: Settings, { context, width, height }: Picture) {
  const colors = context.createLinearGradient(0, 0, 0, height);
  colors.addColorStop(0, String(settings.top));
  colors.addColorStop(1, String(settings.bottom));
  context.fillStyle = colors;
  context.fillRect(0, 0, width, height);
  context.globalAlpha = Number(settings.darkness);
  context.fillStyle = "#000000";
  context.fillRect(0, 0, width, height);
}
