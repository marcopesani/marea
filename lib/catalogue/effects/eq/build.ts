import * as Tone from "tone";
import type { Settings } from "../../types";

export default function build(settings: Settings) {
  const node = new Tone.EQ3(Number(settings.low), Number(settings.mid), Number(settings.high));
  return { input: node, output: node, live: { low: node.low, mid: node.mid, high: node.high }, dispose: () => node.dispose() };
}
