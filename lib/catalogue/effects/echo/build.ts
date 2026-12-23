import * as Tone from "tone";
import type { Settings } from "../../types";

export default function build(settings: Settings) {
  const node = new Tone.FeedbackDelay({
    delayTime: Number(settings.time),
    // 4 beats at the slowest tempo.
    maxDelay: 6,
    feedback: Number(settings.feedback),
    wet: Number(settings.mix),
  });
  return { input: node, output: node, live: { feedback: node.feedback, mix: node.wet }, dispose: () => node.dispose() };
}
