import * as Tone from "tone";
import type { Beat } from "@/lib/listening/beat";
import type { Kind } from "@/lib/listening/model";

/** The same loop in three versions: as recorded, and rebuilt from the notes with two kinds of sound. */
export type Version = "recording" | "voice" | "drums";

/** Every piece starts a little before its hit and fades in and out, so it never clicks. */
const FADE = 0.005;
const START_DELAY = 0.1;
const PEAK = 0.8;

function makeDrums(output: Tone.Gain) {
  const kick = new Tone.MembraneSynth({ octaves: 6, volume: 0 }).connect(output);
  const snareTone = new Tone.Filter(1800, "bandpass").connect(output);
  const snare = new Tone.NoiseSynth({ volume: 2 }).connect(snareTone);
  const hatTone = new Tone.Filter(8000, "highpass").connect(output);
  const hat = new Tone.NoiseSynth({ volume: -8 }).connect(hatTone);
  const hit: Record<Kind, (seconds: number, time: number, loudness: number) => void> = {
    kick: (seconds, time, loudness) => kick.triggerAttackRelease("C1", seconds, time, loudness),
    snare: (seconds, time, loudness) => snare.triggerAttackRelease(seconds, time, loudness),
    hat: (seconds, time, loudness) => hat.triggerAttackRelease(seconds, time, loudness),
  };
  return { hit, nodes: [kick, snare, snareTone, hat, hatTone] };
}

/** Loops the first `length` beats. The three versions run together, so switching keeps the place. */
export function playLoop(recording: AudioBuffer, { tempo, sounds }: Beat, length: number, first: Version) {
  const toSeconds = (beats: number) => (beats * 60) / tempo;
  const loopSeconds = toSeconds(length);
  const firstHit = Math.min(...sounds.map((sound) => sound.source.slices[0].start));
  const outputs: Record<Version, Tone.Gain> = {
    recording: new Tone.Gain(0).toDestination(),
    voice: new Tone.Gain(0).toDestination(),
    drums: new Tone.Gain(0).toDestination(),
  };
  const drums = makeDrums(outputs.drums);
  const loudest = recording.getChannelData(0).reduce((top, x) => Math.max(top, Math.abs(x)), 1e-6);
  const volumes: Record<Version, number> = { recording: PEAK / loudest, voice: PEAK / loudest, drums: PEAK };

  const playPiece = (output: Tone.Gain, time: number, start: number, seconds: number) =>
    new Tone.ToneBufferSource({ url: recording, fadeIn: FADE, fadeOut: FADE })
      .connect(output)
      .start(time - FADE, start - FADE, seconds);

  const loop = new Tone.Loop((time) => {
    playPiece(outputs.recording, time, firstHit, loopSeconds);
    for (const { name, source, notes } of sounds) {
      notes.forEach(([start, noteLength, , loudness], i) => {
        if (start >= length) return;
        const at = time + toSeconds(start);
        playPiece(outputs.voice, at, source.slices[i].start, source.slices[i].seconds);
        drums.hit[name](toSeconds(noteLength), at, loudness);
      });
    }
  }, loopSeconds).start(0);

  const transport = Tone.getTransport();
  transport.start(Tone.now() + START_DELAY);

  // Where each piece starts in the loop and in the recording, in seconds.
  const pieces = sounds
    .flatMap(({ source, notes }) =>
      notes.map(([start], i) => ({ inLoop: toSeconds(start), inRecording: source.slices[i].start })),
    )
    .sort((a, b) => a.inLoop - b.inLoop);
  let heard = first;

  const choose = (version: Version) => {
    heard = version;
    for (const name of Object.keys(outputs) as Version[]) {
      outputs[name].gain.rampTo(name === version ? volumes[name] : 0, 0.02);
    }
  };
  choose(first);

  return {
    choose,
    /** The place in the recording that people hear now, in seconds. */
    position() {
      const now = Math.max(0, transport.getSecondsAtTime(Tone.immediate())) % loopSeconds;
      if (heard === "recording") return firstHit + now;
      const { inLoop, inRecording } = pieces.findLast((piece) => piece.inLoop <= now) ?? pieces[0];
      return inRecording + now - inLoop;
    },
    stop() {
      transport.stop();
      loop.dispose();
      // Pieces planned for later are silent once their output is gone.
      [...drums.nodes, ...Object.values(outputs)].forEach((node) => node.dispose());
    },
  };
}
export type Player = ReturnType<typeof playLoop>;
