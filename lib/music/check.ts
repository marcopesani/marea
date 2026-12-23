import type { Note, Song, Sound, Track } from "@/lib/core/song";
import { type Chord, chordAt, type Harmony, mod12 } from "./chords";

const DRUMS = ["membrane", "metal", "noise"];
export const isDrum = (sound: Pick<Sound, "source">) => DRUMS.includes(sound.source.type);

const LONG = 0.5;
/** Notes after this beat are repeats for the ear and for the check. */
const CHECKED_BEATS = 128;

export type Wrong = { track: Track; sound: Sound; index: number; chord: Chord; beat: number };

/** A semitone above a note of the chord fights with it. The root over a major seventh does not. */
const fights = (chord: Chord, pitch: number) =>
  !chord.tones.includes(mod12(pitch)) && chord.tones.includes(mod12(pitch - 1));

/** A short note that moves on by step is a passing note or a suspension, and good music needs those. */
function resolves(notes: Note[], index: number) {
  const [start, length, pitch] = notes[index];
  const next = notes
    .filter(([other]) => other >= start + length - 0.05 && other <= start + length + 0.5)
    .toSorted((a, b) => a[0] - b[0])[0];
  return length <= 1 && next && Math.abs(next[2] - pitch) <= 2 && next[2] !== pitch;
}

/** Long notes that fight with the chord under them. */
export function wrongNotes(song: Song, harmony: Harmony): Wrong[] {
  if (!harmony.chords.length) return [];
  return song.channels.flatMap((track) => {
    if (track.kind !== "track" || track.mute) return [];
    return track.sounds.filter((sound) => !isDrum(sound)).flatMap((sound) =>
      sound.notes.flatMap(([start, length, pitch], index): Wrong[] => {
        if (length < LONG || start >= track.length || resolves(sound.notes, index)) return [];
        for (let beat = start; beat < CHECKED_BEATS; beat += track.length) {
          const { chord } = chordAt(harmony, beat);
          if (fights(chord, pitch)) return [{ track, sound, index, chord, beat }];
          if (track.length % harmony.length === 0) break;
        }
        return [];
      }),
    );
  });
}

/** Moves a pitch to the nearest note of the chord. */
export function toChord(chord: Chord, pitch: number) {
  const steps = [0, -1, 1, -2, 2, -3, 3];
  return pitch + (steps.find((step) => chord.tones.includes(mod12(pitch + step))) ?? 0);
}
