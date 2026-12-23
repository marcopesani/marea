import * as Tone from "tone";
import type { Settings } from "../../types";

export default function build(settings: Settings) {
  const node = new Tone.BitCrusher(Number(settings.bits));
  node.wet.value = Number(settings.mix);
  return { input: node, output: node, live: { mix: node.wet }, dispose: () => node.dispose() };
}
