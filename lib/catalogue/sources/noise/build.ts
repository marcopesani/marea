import * as Tone from "tone";
import type { Settings } from "../../types";
import { envelopeOf, voices } from "../voices";

/** Tone's noise synth has no pitch, so its trigger has one argument less than the others. */
class PitchlessNoise extends Tone.NoiseSynth {
  // @ts-expect-error the extra first argument is the pitch, which noise does not have
  triggerAttackRelease(_note: number, seconds: number, time: number, loudness: number) {
    return super.triggerAttackRelease(seconds, time, loudness);
  }
}

export default function build(settings: Settings) {
  // Quieter than the other sources by nature, so the same volume sounds equally loud.
  const source = voices(2, Number(settings.volume) + 8, () => {
    const type = settings.color as "white" | "pink" | "brown";
    return new PitchlessNoise({ noise: { type }, envelope: envelopeOf(settings) });
  });
  const filter = new Tone.Filter({
    type: "bandpass",
    frequency: Number(settings.tone),
    Q: Number(settings.width),
  });
  source.output.connect(filter);
  return {
    ...source,
    output: filter,
    dispose() {
      source.dispose();
      filter.dispose();
    },
  };
}
