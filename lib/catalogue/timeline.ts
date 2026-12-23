import type { Song, Value } from "@/lib/core/song";
import { catalogue } from ".";
import type { Moment, SignalEntry } from "./types";

export const signals = new Map<string, SignalEntry>(catalogue.signals.map((entry) => [entry.id, entry]));

export type MoodMove = { from: number; to: number; start: number; beats: number };

/** The song that plays from this bar line on. */
export type Bar = {
  song: Song;
  beat: number;
  time: number;
  moods: Record<string, MoodMove>;
};

export const secondsPerBeat = (song: Song) => 60 / song.tempo;

const remainder = (value: number, length: number) => ((value % length) + length) % length;

/** Beats from `beat` to the next start of a looped note. Rounded, so a note on the grid gives exactly 0. */
export const untilNote = (start: number, length: number, beat: number) =>
  remainder(Math.round((start - beat) * 1e6) / 1e6, length);

function moodAt({ from, to, start, beats }: MoodMove, beat: number) {
  const progress = beats === 0 ? 1 : Math.min(1, Math.max(0, (beat - start) / beats));
  return from + (to - from) * progress;
}

/** The bar that starts now. A mood value travels from where it is to its new value. */
export function nextBar(song: Song, beat: number, time: number, previous?: Bar): Bar {
  const moods = Object.entries(song.moods).map(([name, { value, bars }]) => {
    const old = previous?.moods[name];
    if (old?.to === value) return [name, old];
    return [name, { from: old ? moodAt(old, beat) : 0, to: value, start: beat, beats: bars * song.beatsPerBar }];
  });
  return { song, beat, time, moods: Object.fromEntries(moods) };
}

export function momentAt({ song, moods }: Bar, beat: number): Moment {
  return {
    beat,
    mood: (name) => moodAt(moods[name], beat),
    sinceHit(id, name) {
      const track = song.channels.find((one) => one.id === id);
      if (track?.kind !== "track") return Infinity;
      return Math.min(
        ...track.sounds
          .filter((sound) => !name || sound.name === name)
          .flatMap(({ notes }) => notes)
          .filter(([start]) => start < track.length)
          .map(([start]) => untilNote(beat, track.length, start)),
      );
    },
  };
}

/** What a value is at a moment, inside the limits of its parameter. */
export function valueAt<V extends Value>(value: V, moment: Moment, limits = { min: -Infinity, max: Infinity }) {
  if (typeof value !== "object") return value as number | string;
  const moved = value.base + value.amount * signals.get(value.signal)!.at(value, moment);
  return Math.min(limits.max, Math.max(limits.min, moved));
}
