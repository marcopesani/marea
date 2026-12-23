import * as Tone from "tone";
import type { Settings } from "../../types";
import { envelopeOf, voices } from "../voices";

export default function build(settings: Settings) {
  const options = {
    oscillator: { type: settings.wave } as Tone.MonoSynthOptions["oscillator"],
    portamento: Number(settings.slide),
    envelope: envelopeOf(settings),
    filter: { Q: Number(settings.resonance) },
    filterEnvelope: {
      attack: 0.005,
      decay: Number(settings.filterDecay),
      sustain: 0.1,
      release: Number(settings.release),
      baseFrequency: Number(settings.cutoff),
      octaves: Number(settings.octaves),
    },
  };
  return voices(1, Number(settings.volume), () => new Tone.MonoSynth(options));
}
