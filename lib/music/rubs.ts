import type { Note, Song } from "@/lib/core/song";
import { isDrum, toChord } from "./check";
import { chordAt, type Harmony, mod12 } from "./chords";

/** Repeats after this beat bring nothing new for the check. */
const CHECKED_BEATS = 64;
/** Notes that are closer than this belong to one chord, also when it is rolled. */
const ROLL = 0.2;
const LONG = 0.4;
/** A note alone that is not longer than this may pass between two chord notes. */
const PASSING = 0.5;

type Sounding = { note: Note; canChange: boolean; start: number; end: number; pitch: number; inChord: boolean };

function soundingNotes(song: Song, fixed: Set<string>): Sounding[] {
  return song.channels.flatMap((track) => {
    if (track.kind !== "track" || track.mute) return [];
    return track.sounds.filter((sound) => !isDrum(sound)).flatMap(({ name, notes }) =>
      notes.filter(([start]) => start < track.length).flatMap((note) => {
        const [from, length, pitch] = note;
        const inChord = notes.filter(([other]) => Math.abs(other - from) < ROLL).length >= 3;
        const turns = Math.ceil((CHECKED_BEATS - from) / track.length);
        return Array.from({ length: turns }, (_, turn): Sounding => {
          const start = from + turn * track.length;
          return { note, canChange: !fixed.has(`${track.id}/${name}`), start, end: start + length, pitch, inChord };
        });
      }),
    );
  });
}

/** A semitone or a minor ninth. The flat ninth over the root is the colour of a dominant chord, so it stays. */
function rubs(low: Sounding, high: Sounding, harmony: Harmony) {
  if ((high.pitch - low.pitch) % 12 !== 1) return false;
  const { chord } = chordAt(harmony, Math.max(low.start, high.start));
  return !(mod12(low.pitch) === chord.root && chord.tones.includes(mod12(high.pitch)));
}

/**
 * Two parts that hold notes a semitone apart. A chord leaves its note out, as an arranger would do under a melody.
 * Without a chord, the note that is not in the harmony moves. `fixed` sounds stay.
 */
export function withoutRubs(song: Song, harmony: Harmony, fixed: Set<string>): Song {
  if (!harmony.chords.length) return song;
  const all = soundingNotes(song, fixed).toSorted((a, b) => a.start - b.start);
  const out = new Set<Note>();
  const moved = new Map<Note, Note>();
  const isDone = ({ note }: Sounding) => out.has(note) || moved.has(note);

  all.forEach((one, index) => {
    for (let next = index + 1; next < all.length && all[next].start < one.end - LONG; next++) {
      const other = all[next];
      const [low, high] = one.pitch < other.pitch ? [one, other] : [other, one];
      if (Math.min(one.end, other.end) - other.start < LONG || isDone(low) || isDone(high)) continue;
      if (!rubs(low, high, harmony)) continue;
      const extra = [low, high].find((sounding) => sounding.inChord && sounding.canChange);
      if (extra) out.add(extra.note);
      else {
        const { chord } = chordAt(harmony, other.start);
        const wrong = [low, high].find((sounding) => sounding.canChange && sounding.end - sounding.start > PASSING && !chord.tones.includes(mod12(sounding.pitch)));
        if (wrong) moved.set(wrong.note, [wrong.note[0], wrong.note[1], toChord(chord, wrong.pitch), wrong.note[3]]);
      }
    }
  });
  if (!out.size && !moved.size) return song;

  const channels = song.channels.map((track) =>
    track.kind !== "track"
      ? track
      : {
          ...track,
          sounds: track.sounds.map((sound) => ({
            ...sound,
            notes: sound.notes.filter((note) => !out.has(note)).map((note) => moved.get(note) ?? note),
          })),
        },
  );
  return { ...song, channels };
}
