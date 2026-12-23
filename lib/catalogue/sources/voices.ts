import * as Tone from "tone";
import type { Settings, Source } from "../types";

type Voice = Tone.ToneAudioNode & {
  triggerAttackRelease(note: number, seconds: number, time: number, loudness: number): unknown;
};

const hertz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/**
 * Several copies of a synth that can play only one note at a time.
 * A copy cannot start twice at the same moment, so a note goes to the copy that rested most.
 */
export function voices(count: number, volume: number, make: () => Voice): Source {
  const output = new Tone.Volume(volume);
  const all = Array.from({ length: count }, () => ({ voice: make().connect(output), last: -1 }));
  return {
    output,
    play(pitch, seconds, time, loudness) {
      const next = all.reduce((a, b) => (b.last < a.last ? b : a));
      if (time <= next.last) return;
      next.last = time;
      next.voice.triggerAttackRelease(hertz(pitch), seconds, time, loudness);
    },
    dispose() {
      all.forEach(({ voice }) => voice.dispose());
      output.dispose();
    },
  };
}

type Poly = Tone.PolySynth<Tone.Synth> | Tone.PolySynth<Tone.FMSynth> | Tone.PolySynth<Tone.AMSynth>;

export function poly(synth: Poly, volume: number): Source {
  synth.maxPolyphony = 24;
  synth.volume.value = volume;
  return {
    output: synth,
    play: (pitch, seconds, time, loudness) =>
      synth.triggerAttackRelease(hertz(pitch), seconds, time, loudness),
    dispose: () => synth.dispose(),
  };
}

export const envelopeOf = (settings: Settings) => ({
  attack: Number(settings.attack),
  decay: Number(settings.decay),
  sustain: Number(settings.sustain),
  release: Number(settings.release),
});
