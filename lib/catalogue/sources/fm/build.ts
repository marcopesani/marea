import * as Tone from "tone";
import type { Settings } from "../../types";
import { envelopeOf, poly } from "../voices";

export default function build(settings: Settings) {
  const synth = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: Number(settings.harmonicity),
    modulationIndex: Number(settings.brightness),
    envelope: envelopeOf(settings),
    modulationEnvelope: envelopeOf(settings),
  });
  // Quieter than the other sources by nature, so the same volume sounds equally loud.
  return poly(synth, Number(settings.volume) + 9);
}
