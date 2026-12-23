import * as Tone from "tone";
import type { Settings } from "../../types";

export default function build(settings: Settings) {
  const node = new Tone.Chorus({
    frequency: Number(settings.speed),
    depth: Number(settings.depth),
    wet: Number(settings.mix),
  }).start();
  return { input: node, output: node, live: { mix: node.wet }, dispose: () => node.dispose() };
}
