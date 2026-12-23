import * as Tone from "tone";
import type { Settings } from "../../types";
import { voices } from "../voices";

export default function build(settings: Settings) {
  const options = {
    pitchDecay: Number(settings.drop),
    octaves: Number(settings.octaves),
    envelope: { attack: 0.001, decay: Number(settings.decay), sustain: 0, release: 0.1 },
  };
  return voices(2, Number(settings.volume), () => new Tone.MembraneSynth(options));
}
