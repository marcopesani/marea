import * as Tone from "tone";
import type { Settings } from "../../types";

export default function build(settings: Settings) {
  const node = new Tone.Distortion({ distortion: Number(settings.amount), wet: Number(settings.mix) });
  return { input: node, output: node, live: { mix: node.wet }, dispose: () => node.dispose() };
}
