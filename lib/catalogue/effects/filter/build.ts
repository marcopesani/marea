import * as Tone from "tone";
import type { Settings } from "../../types";

export default function build(settings: Settings) {
  const node = new Tone.Filter({
    type: settings.kind as BiquadFilterType,
    frequency: Number(settings.frequency),
    Q: Number(settings.resonance),
    rolloff: -24,
  });
  return { input: node, output: node, live: { frequency: node.frequency, resonance: node.Q }, dispose: () => node.dispose() };
}
