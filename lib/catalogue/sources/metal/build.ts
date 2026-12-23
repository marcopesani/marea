import * as Tone from "tone";
import type { Settings } from "../../types";
import { voices } from "../voices";

export default function build(settings: Settings) {
  const decay = Number(settings.decay);
  const options = {
    harmonicity: Number(settings.harmonicity),
    modulationIndex: Number(settings.brightness),
    resonance: Number(settings.tone),
    envelope: { attack: 0.001, decay, release: decay },
  };
  return voices(1, Number(settings.volume), () => new Tone.MetalSynth(options));
}
