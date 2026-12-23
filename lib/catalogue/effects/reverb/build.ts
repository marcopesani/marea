import * as Tone from "tone";
import type { Settings } from "../../types";

export default function build(settings: Settings) {
  const node = new Tone.Reverb({ decay: Number(settings.seconds), wet: Number(settings.mix) });
  return { input: node, output: node, live: { mix: node.wet }, dispose: () => node.dispose() };
}
