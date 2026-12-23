import * as Tone from "tone";
import type { Settings } from "../../types";

export default function build(settings: Settings) {
  const node = new Tone.Panner(Number(settings.position));
  return { input: node, output: node, live: { position: node.pan }, dispose: () => node.dispose() };
}
