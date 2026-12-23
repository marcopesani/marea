import type { Note, Song } from "@/lib/core/song";
import { chordOf, mod12, nameOf } from "./chords";

const MAJOR: [step: number, chord: string][] = [[0, "maj7"], [2, "m7"], [4, "m7"], [5, "maj7"], [7, "7"], [9, "m7"], [11, "m7b5"]];
const scaleOf = (tonic: number) => MAJOR.map(([step]) => mod12(tonic + step));
const range = (size: number) => Array.from({ length: size }, (_, index) => index);
const note = (pitch: number) => nameOf(pitch).replace(/-?\d+$/, "");

/** How long each pitch class sounds in a bar. */
function weights(notes: Note[], from: number, to: number) {
  const sum = new Map<number, number>();
  for (const [start, length, pitch] of notes) {
    const time = Math.min(start + length, to) - Math.max(start, from);
    if (time > 0) sum.set(mod12(pitch), (sum.get(mod12(pitch)) ?? 0) + time);
  }
  return sum;
}

/** The chords that agree with each bar of a sung melody, best first. */
export function chordsFor(notes: Note[], length: number, beatsPerBar: number): string[] {
  const all = weights(notes, 0, length);
  const inScale = (tonic: number) => scaleOf(tonic).reduce((sum, tone) => sum + (all.get(tone) ?? 0), 0);
  // The last note is often home, so it decides between two scales that fit equally.
  const last = notes.toSorted((a, b) => a[0] - b[0]).at(-1)?.[2] ?? 0;
  const tonic = range(12).toSorted((a, b) => inScale(b) - inScale(a) || Number(mod12(last) === b) - Number(mod12(last) === a))[0];
  const chords = MAJOR.map(([step, kind]) => chordOf(note(tonic + step) + kind)!);
  return range(Math.ceil(length / beatsPerBar)).map((bar) => {
    const heard = [...weights(notes, bar * beatsPerBar, (bar + 1) * beatsPerBar)];
    const score = (tones: number[]) =>
      heard.reduce((sum, [tone, time]) => {
        if (tones.includes(tone)) return sum + time;
        return sum - time * (tones.includes(mod12(tone - 1)) ? 2 : 0.5);
      }, 0);
    return chords.toSorted((a, b) => score(b.tones) - score(a.tones)).slice(0, 3).map(({ symbol }) => symbol).join(" or ");
  });
}

/** What a trained ear tells the composer before the work: which chords fit under a voice. */
export function heardIn(song: Song): string {
  if (song.harmony) return "";
  return song.channels
    .flatMap((track) => (track.kind === "track" && track.from === "voice" ? [track] : []))
    .map((track) => {
      const notes = track.sounds.flatMap((sound) => sound.notes);
      const last = notes.toSorted((a, b) => a[0] - b[0]).at(-1);
      const ending = last ? ` The melody ends on ${note(last[2])}, so the last chord contains it and is home: no turnaround after it.` : "";
      return `The track "${track.id}" is a voice and you cannot change its notes. Chords that agree with it, bar by bar: ${chordsFor(notes, track.length, song.beatsPerBar).join(" | ")}. Choose one for each bar, so that they make a progression. You can add sevenths and ninths that agree.${ending}`;
    })
    .join("\n");
}
