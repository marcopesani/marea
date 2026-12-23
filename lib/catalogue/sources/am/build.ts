import * as Tone from "tone";
import type { Settings } from "../../types";
import { envelopeOf, poly } from "../voices";

export default function build(settings: Settings) {
  const synth = new Tone.PolySynth(Tone.AMSynth, {
    harmonicity: Number(settings.harmonicity),
    envelope: envelopeOf(settings),
  });
  // Quieter than the other sources by nature, so the same volume sounds equally loud.
  return poly(synth, Number(settings.volume) + 13);
}
