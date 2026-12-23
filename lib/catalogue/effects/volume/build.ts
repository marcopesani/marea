import * as Tone from "tone";
import type { Settings } from "../../types";

export default function build(settings: Settings) {
  const node = new Tone.Volume(Number(settings.db));
  return { input: node, output: node, live: { db: node.volume }, dispose: () => node.dispose() };
}
