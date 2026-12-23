import { limits } from "@/lib/core/limits";
import type { Note } from "@/lib/core/song";
import { chordAt, degreeOf, type Harmony, mod12, nameOf, pitchOf, voicings } from "./chords";

/** What a line needs to know about the song around it. */
export type Place = { harmony: Harmony; beatsPerBar: number; length: number; hasBass: boolean; isBass: boolean };
export type Line = { notes: Note[]; length: number; problems: string[] };

const LOUDNESS = { "!": 0.95, "": 0.72, "?": 0.42 } as const;
const HITS: Record<string, number> = { X: 0.95, x: 0.7, O: 0.7, o: 0.35 };
/** Half notes, quarters, eighths, triplets, sixteenths, sextuplets, thirty-seconds. */
const STEPS_PER_BEAT = [0.5, 1, 2, 3, 4, 6, 8];
const MAX_REPEATS = 64;
/** The pitch of a drum that has no pitch of its own. */
const DRUM = 33;

const isGrid = (text: string) => /[xo]/i.test(text) && /^[xo.\-|\s]+$/i.test(text);

/** A drum line: each bar is cut in as many equal steps as it has signs. */
function gridNotes(text: string, pitch: number, beatsPerBar: number): { notes: Note[]; length: number } {
  const bars = text.replace(/\s/g, "").split("|").filter(Boolean);
  const notes = bars.flatMap((bar, index) => {
    // A bar with a sign too many or too few is a counting mistake: its signs are sixteenths.
    const perBeat = STEPS_PER_BEAT.find((steps) => steps * beatsPerBar === bar.length) ?? 4;
    return [...bar.slice(0, perBeat * beatsPerBar)].flatMap((sign, step): Note[] => {
      const loudness = HITS[sign];
      return loudness ? [[index * beatsPerBar + step / perBeat, 1 / Math.max(4, perBeat), pitch, loudness]] : [];
    });
  });
  return { notes, length: bars.length * beatsPerBar };
}

/** Signs of the grid between words, as in "@3 x." or "o:.25": every sign becomes a word. */
const hitsOf = (text: string) =>
  text
    .replace(/(?<=^|[\s|])[xo.]+(?=$|[\s|])/gi, (signs) => [...signs].map((sign) => (sign === "." ? "-:.25" : `${sign}:.25`)).join(" "))
    .replace(/\bo:([\d./]+)[!?]?/g, "x:$1?")
    .replace(/\bX:([\d./]+)[!?]?/g, "x:$1!");

type Step = { start: number; length: number; loudness: number; word: string };

/** Reads the words one after the other. "|" goes to the next bar line, "@2" to beat 2 of this bar. */
function stepsOf(text: string, beatsPerBar: number, problems: string[]) {
  const steps: Step[] = [];
  let bar = 0;
  let beat = 0;
  let jump: number | null = null;
  let end = 0;
  const bars = text.trim().replace(/^\||\|$/g, "").split("|");
  for (const words of bars) {
    beat = bar * beatsPerBar;
    for (const word of words.trim().split(/\s+/).filter(Boolean)) {
      if (word.startsWith("@")) {
        jump = bar * beatsPerBar + (Number(word.slice(1)) || 0);
        continue;
      }
      const [, what, size, mark = ""] = word.replace(/^-(?=[\d.])/, "-:").match(/^(.+?):(\d*\.?\d+(?:\/\d+)?)([!?]?)-?$/) ?? [];
      if (!what) {
        problems.push(`cannot read "${word}"`);
        continue;
      }
      const [top, bottom = 1] = size.split("/").map(Number);
      const length = top / bottom;
      // The same notes twice at the same moment is a counting mistake: the second time comes after the first.
      if (jump !== null && !steps.some((step) => step.start === jump && step.word === what)) beat = jump;
      jump = null;
      if (what !== "-" && length > 0) {
        steps.push({ start: beat, length, loudness: LOUDNESS[mark as "!"], word: what });
      }
      beat += length;
      end = Math.max(end, beat);
    }
    // A line without bar lines can be as long as it wants. A bar that is a little too long is a counting
    // mistake and ends at the bar line. A bar that is much too long takes the bars that it needs.
    const needed = end / beatsPerBar - bar;
    bar += Math.max(bars.length > 1 ? 1 : 0, Math.ceil(needed - (needed < 1.5 ? 0.49 : 0.001)));
    const line = bar * beatsPerBar;
    if (bars.length > 1) while (steps.length && steps.at(-1)!.start >= line - 0.001) steps.pop();
    for (const step of steps) if (bars.length > 1) step.length = Math.min(step.length, line - step.start);
    end = Math.min(end, Math.max(line, beatsPerBar));
  }
  return { steps, bars: Math.max(1, bar), end };
}

const near = (pitch: number, around: number) => around + ((mod12(pitch - around) + 6) % 12) - 6;

/**
 * Turns a line into notes. A word is WHAT:LENGTH in beats, with "!" for loud and "?" for soft. WHAT is:
 * a note name (C#5, or C4+E4 together), "-" for silence, "x" for the whole chord of the moment, "v1" to
 * "v6" for one voice of that chord, a degree of that chord ("1", "b7", "9"), or ">" for a step into the next root.
 * A short line repeats until the end of the loop, and x, v, degrees and ">" follow the chords.
 */
export function lineOf(text: string, place: Place, isDrum: boolean): Line {
  const problems: string[] = [];
  const options: Record<string, number> = {};
  const body = text.replace(/\b(around|voices|roll)=([\w#.]+)/g, (_, name, value) => {
    options[name] = pitchOf(value) ?? Number(value);
    return "";
  });
  const { harmony, beatsPerBar } = place;
  if (isGrid(body)) {
    const pattern = gridNotes(body, options.around || (isDrum ? DRUM : 60), beatsPerBar);
    return { ...repeated(pattern.notes, pattern.length, withoutExtraBars(Math.max(place.length, pattern.length), place)), problems };
  }

  const { steps, bars, end } = stepsOf(isDrum ? hitsOf(body) : body, beatsPerBar, problems);
  const follows = !isDrum && steps.some(({ word }) => word.split("+").some((one) => pitchOf(one) === null));
  if (follows && !harmony.chords.length) return { notes: [], length: place.length, problems: ["there is no harmony to follow"] };

  const whole = place.length % beatsPerBar === 0;
  const size = whole ? bars * beatsPerBar : Math.max(end, beatsPerBar / 2);
  // A line that follows the chords must play all of them.
  const written = withoutExtraBars(Math.min(Math.max(place.length, size), limits.loopBeats), place);
  const length = follows && whole ? multiple(written, harmony.length) : written;
  const voiced = follows ? voicings(harmony, options.voices || 4, options.around || 62, place.hasBass) : [];
  const around = options.around || (place.isBass ? 35 : 64);
  const scale = harmony.chords.flatMap(({ chord }) => chord.tones);

  const pitchesOf = (word: string, beat: number, duration: number): number[] => {
    const pitch = pitchOf(word);
    if (pitch !== null) return [pitch];
    if (isDrum) return [options.around || DRUM];
    const now = chordAt(harmony, beat);
    const voicing = voiced[harmony.chords.indexOf(now)];
    if (word === "x") return voicing;
    if (/^v\d$/.test(word)) {
      const index = Number(word[1]) - 1;
      return [voicing[index % voicing.length] + 12 * Math.floor(index / voicing.length)];
    }
    if (word === ">") {
      const target = near(chordAt(harmony, beat + duration).chord.bass, around);
      const from = near(now.chord.bass, around);
      const side = from < target ? -1 : 1;
      // A long approach is a fifth: a step would fight with the chord for too long.
      if (from === target || duration > 0.5) return [target + 7 * side];
      const isIn = (tones: number[]) => [side, 2 * side].find((one) => tones.includes(mod12(target + one)));
      const step = isIn(now.chord.tones) ?? isIn(scale);
      return [target + (step ?? side)];
    }
    const [, sign, degree] = word.match(/^([b#]?)(\d{1,2})$/) ?? [];
    if (!degree || Number(degree) < 1 || Number(degree) > 13) {
      problems.push(`cannot read "${word}"`);
      return [];
    }
    const root = near(degree === "1" && !sign ? now.chord.bass : now.chord.root, around);
    return [root + (degree === "1" ? 0 : degreeOf(now.chord, sign, Number(degree)))];
  };

  const notes: Note[] = [];
  for (let turn = 0; turn < MAX_REPEATS && turn * size < length; turn++) {
    for (const { start, length: duration, loudness, word } of steps) {
      const beat = turn * size + start;
      if (beat >= length - 0.001) continue;
      const pitches = word.split("+").flatMap((one) => pitchesOf(one, beat, duration));
      pitches.forEach((pitch, index) => notes.push([beat + index * (options.roll || 0), duration, pitch, loudness]));
    }
  }
  return { notes: notes.slice(0, limits.notes), length, problems: [...new Set(problems)] };
}

/** One or two bars more than a long harmony are a counting mistake: the line would move away from its chords. */
const withoutExtraBars = (length: number, { harmony, beatsPerBar }: Place) => {
  const extra = length - harmony.length;
  return harmony.length >= 8 * beatsPerBar && extra > 0 && extra <= 2 * beatsPerBar ? harmony.length : length;
};

const multiple = (length: number, of: number) => Math.max(1, Math.ceil(length / of - 0.001)) * of;

function repeated(notes: Note[], size: number, length: number) {
  const turns = Math.ceil(length / size);
  const all = Array.from({ length: turns }, (_, turn) =>
    notes.map(([start, ...rest]): Note => [start + turn * size, ...rest]),
  ).flat();
  return { notes: all.filter(([start]) => start < length - 0.001), length };
}

const short = (value: number) => String(Math.round(value * 100) / 100);

/** The notes of a sound as a line that the model can read and write. */
export function textOf(notes: Note[], length: number, beatsPerBar: number, isDrum: boolean): string {
  if (isDrum) {
    const grid = gridOf(notes, length, beatsPerBar);
    if (grid) return once(grid).join("|");
  }
  const mark = (loudness: number) => (loudness > 0.85 ? "!" : loudness < 0.55 ? "?" : "");
  const chords = new Map<string, Note[]>();
  for (const note of notes.filter(([start]) => start < length).toSorted((a, b) => a[0] - b[0] || a[2] - b[2])) {
    const key = `${short(note[0])} ${short(note[1])}`;
    chords.set(key, [...(chords.get(key) ?? []), note]);
  }
  const bars: string[] = Array.from({ length: Math.ceil(length / beatsPerBar) }, () => "");
  let now = 0;
  for (const group of chords.values()) {
    const [start, duration, , loudness] = group[0];
    const bar = Math.floor(start / beatsPerBar + 0.0001);
    if (now < bar * beatsPerBar || start < now - 0.01) now = bar * beatsPerBar;
    const beat = start - bar * beatsPerBar;
    if (Math.abs(start - now) > 0.01) bars[bar] += `@${short(beat)} `;
    bars[bar] += `${isDrum ? "x" : group.map(([, , pitch]) => nameOf(pitch)).join("+")}:${short(duration)}${mark(loudness)} `;
    now = start + duration;
  }
  return once(bars).map((bar) => bar.trim() || `-:${beatsPerBar}`).join(" | ");
}

/** Loops inside the loop are written once. */
function once(bars: string[]) {
  const size = bars.findIndex((_, i) => i > 0 && bars.length % i === 0 && bars.every((bar, j) => bar === bars[j % i]));
  return size > 0 ? bars.slice(0, size) : bars;
}

/** Drums as a grid of sixteenths, or null if some hits are between the steps. */
function gridOf(notes: Note[], length: number, beatsPerBar: number) {
  const steps = Array.from({ length: Math.round(length * 4) }, () => ".");
  for (const [start, , , loudness] of notes) {
    if (start >= length) continue;
    if (Math.abs(start * 4 - Math.round(start * 4)) > 0.01) return null;
    steps[Math.round(start * 4)] = loudness > 0.85 ? "X" : loudness < 0.55 ? "o" : "x";
  }
  const size = beatsPerBar * 4;
  return Array.from({ length: Math.ceil(steps.length / size) }, (_, bar) => steps.slice(bar * size, (bar + 1) * size).join(""));
}
