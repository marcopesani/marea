import * as Tone from "tone";
import type { Settings } from "../../types";
import { envelopeOf, poly } from "../voices";

export default function build(settings: Settings) {
  const oscillator = { type: settings.wave } as Tone.SynthOptions["oscillator"];
  const synth = new Tone.PolySynth(Tone.Synth, { oscillator, envelope: envelopeOf(settings) });
  return poly(synth, Number(settings.volume));
}
