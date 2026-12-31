import { chordPitches, chordRoot } from "./chords";

export const LAYERS = ["harmony", "bass", "percussion", "lead"] as const;
export type Layer = (typeof LAYERS)[number];
export const PERCUSSION = ["kick", "clap", "hats", "tambourine"] as const;
/** Everything that has its own place in the mix. */
export const TRACKS = [...PERCUSSION, "bass", "harmony", "lead"] as const;
export type Track = (typeof TRACKS)[number];

export type Style = "plain" | "disco" | "house" | "funk";
export type Instrument =
  | "electric piano"
  | "piano"
  | "organ"
  | "strings"
  | "synth"
  | "brass"
  | "flute"
  | "finger bass"
  | "synth bass"
  | "slap bass";

/** Pitch is a MIDI number. Start and length are in beats, from the start of the melody. */
export type MelodyNote = { pitch: number; start: number; length: number };

export type Song = {
  bpm: number;
  style: Style;
  /** One chord for each bar. */
  chords: string[];
  // On/off flags and not lists, so two overlapping commands can switch two parts.
  instruments: {
    harmony: Instrument;
    bass: Instrument;
    lead: Instrument;
    percussion: Record<(typeof PERCUSSION)[number], boolean>;
  };
  activeLayers: Record<Layer, boolean>;
  leadMelody: MelodyNote[];
};

export type Patch = { [Key in keyof Song]?: Song[Key] extends unknown[] ? Song[Key] : DeepPartial<Song[Key]> };
type DeepPartial<T> = T extends object ? { [Key in keyof T]?: DeepPartial<T[Key]> } : T;

/** Only a plain beat: the empty room before the first commands. */
export const BARE_SONG: Song = {
  bpm: 120,
  style: "plain",
  chords: ["Am7", "Am7", "Dm7", "Em7"],
  instruments: {
    harmony: "electric piano",
    bass: "finger bass",
    lead: "synth",
    percussion: { kick: true, clap: true, hats: true, tambourine: false },
  },
  activeLayers: { harmony: false, bass: false, percussion: true, lead: false },
  leadMelody: [
    { pitch: 76, start: 0, length: 0.75 },
    { pitch: 74, start: 0.75, length: 0.75 },
    { pitch: 72, start: 1.5, length: 0.5 },
    { pitch: 69, start: 2.5, length: 1.5 },
    { pitch: 72, start: 4.5, length: 0.5 },
    { pitch: 74, start: 5, length: 0.5 },
    { pitch: 76, start: 5.5, length: 1 },
    { pitch: 79, start: 6.5, length: 1.5 },
    { pitch: 81, start: 8, length: 0.75 },
    { pitch: 79, start: 8.75, length: 0.75 },
    { pitch: 76, start: 9.5, length: 0.5 },
    { pitch: 74, start: 10.5, length: 1.5 },
    { pitch: 74, start: 12, length: 0.5 },
    { pitch: 76, start: 12.5, length: 0.5 },
    { pitch: 74, start: 13, length: 0.5 },
    { pitch: 71, start: 13.5, length: 2 },
  ],
};

export const DISCO_SONG: Song = {
  ...BARE_SONG,
  style: "disco",
  activeLayers: { harmony: true, bass: true, percussion: true, lead: false },
};

type Leaf = { path: string[]; value: unknown };

/** The single values that a patch writes. A list is one value. */
export function leaves(patch: object, path: string[] = []): Leaf[] {
  return Object.entries(patch).flatMap(([key, value]) =>
    typeof value === "object" && !Array.isArray(value)
      ? leaves(value, [...path, key])
      : [{ path: [...path, key], value }],
  );
}

/** A copy of the song with these values. Everything else stays as it is. */
export function write(song: Song, values: Leaf[]): Song {
  const copy = structuredClone(song);
  for (const { path, value } of values) {
    const parent = path.slice(0, -1).reduce<Record<string, unknown>>(
      (at, key) => at[key] as Record<string, unknown>,
      copy,
    );
    parent[path.at(-1)!] = structuredClone(value);
  }
  return copy;
}

export const STEPS_PER_BEAT = 4;
export const STEPS_PER_BAR = 16;

/** Start and length in sixteenths, pitch as a MIDI number, loudness from 0 to 1. */
export type Note = [step: number, steps: number, pitch: number, loudness: number];
/** A loop that starts at step `origin` of the session. */
export type Part = { instrument: string; origin: number; loop: number; notes: Note[] };
export type Score = Record<Track, Part>;

type Hit = [step: number, steps: number, loudness: number];
type BassHit = [step: number, steps: number, semitones: number, loudness: number];
type Groove = { kick: Hit[]; clap: Hit[]; hats: Hit[]; harmony: Hit[]; bass: BassHit[] };

const every = (gap: number, from: number, steps: number, loudness: number): Hit[] =>
  Array.from({ length: Math.ceil((STEPS_PER_BAR - from) / gap) }, (_, i) => [from + i * gap, steps, loudness]);

const GROOVES: Record<Style, Groove> = {
  plain: {
    kick: every(8, 0, 1, 0.9),
    clap: every(8, 4, 1, 0.7),
    hats: every(2, 0, 1, 0.5),
    harmony: [[0, 15, 0.7]],
    bass: [
      [0, 6, 0, 0.8],
      [8, 6, 0, 0.7],
    ],
  },
  disco: {
    kick: every(4, 0, 1, 1),
    clap: every(8, 4, 1, 0.9),
    // The open hat between the beats is the sound of disco.
    hats: [...every(4, 2, 2, 0.85), ...every(4, 0, 1, 0.45), ...every(4, 1, 1, 0.3)],
    harmony: [
      [0, 2, 0.8],
      [3, 2, 0.65],
      [6, 3, 0.85],
      [10, 3, 0.75],
      [14, 1, 0.6],
    ],
    bass: [0, 4, 8, 12].flatMap((step): BassHit[] => [
      [step, 2, 0, 0.9],
      [step + 2, 1, 12, 0.75],
      ...(step === 12 ? ([[15, 1, 7, 0.65]] as BassHit[]) : []),
    ]),
  },
  house: {
    kick: every(4, 0, 1, 1),
    clap: every(8, 4, 1, 0.8),
    hats: [...every(4, 2, 2, 0.8), ...every(4, 3, 1, 0.3)],
    harmony: [
      [0, 2, 0.85],
      [3, 2, 0.75],
      [6, 2, 0.8],
      [9, 2, 0.75],
      [12, 3, 0.85],
    ],
    bass: [
      [2, 2, 0, 0.9],
      [6, 2, 0, 0.85],
      [10, 2, 0, 0.9],
      [13, 1, 12, 0.65],
      [14, 2, 0, 0.85],
    ],
  },
  funk: {
    kick: [
      [0, 1, 1],
      [6, 1, 0.8],
      [10, 1, 0.9],
    ],
    clap: [
      [4, 1, 0.9],
      [7, 1, 0.25],
      [9, 1, 0.25],
      [12, 1, 0.9],
    ],
    hats: [...every(2, 0, 1, 0.55), ...every(4, 3, 1, 0.3)],
    harmony: [
      [2, 1, 0.8],
      [3, 1, 0.55],
      [7, 1, 0.75],
      [10, 2, 0.85],
      [15, 1, 0.6],
    ],
    bass: [
      [0, 2, 0, 1],
      [3, 1, 0, 0.6],
      [6, 1, 12, 0.8],
      [7, 1, 10, 0.7],
      [10, 2, 0, 0.9],
      [13, 1, 7, 0.7],
      [14, 1, 10, 0.75],
    ],
  },
};

const TAMBOURINE = Array.from({ length: STEPS_PER_BAR }, (_, step): Hit => {
  const accent = step % 8 === 4 ? 1 : [0.7, 0.3, 0.55, 0.35][step % 4];
  return [step, 1, accent];
});

const melodySteps = (melody: MelodyNote[]) => {
  const end = Math.max(...melody.map(({ start, length }) => start + length)) * STEPS_PER_BEAT;
  let loop = STEPS_PER_BAR;
  while (loop < end) loop *= 2;
  return loop;
};

/** Where the chord progression and the melody start, as a step of the session. */
export type Origins = { chords: number; leadMelody: number };

/** Turns the song into the notes of every track. A silent track has no notes. */
export function scoreOf(song: Song, origins: Origins): Score {
  const { activeLayers, instruments, chords, leadMelody } = song;
  const groove = GROOVES[song.style];

  const drum = (name: (typeof PERCUSSION)[number], hits: Hit[]): Part => ({
    instrument: name,
    origin: 0,
    loop: STEPS_PER_BAR,
    notes:
      activeLayers.percussion && instruments.percussion[name]
        ? hits.map(([step, steps, loudness]) => [step, steps, 60, loudness])
        : [],
  });
  const pitched = (layer: "harmony" | "bass", notesOf: (chord: string, bar: number) => Note[]): Part => ({
    instrument: instruments[layer],
    origin: origins.chords,
    loop: chords.length * STEPS_PER_BAR,
    notes: activeLayers[layer] ? chords.flatMap((chord, i) => notesOf(chord, i * STEPS_PER_BAR)) : [],
  });

  return {
    kick: drum("kick", groove.kick),
    clap: drum("clap", groove.clap),
    hats: drum("hats", groove.hats),
    tambourine: drum("tambourine", TAMBOURINE),
    bass: pitched("bass", (chord, bar) =>
      groove.bass.map(([step, steps, semitones, loudness]) => [
        bar + step,
        steps,
        chordRoot(chord) + semitones,
        loudness,
      ]),
    ),
    harmony: pitched("harmony", (chord, bar) =>
      groove.harmony.flatMap(([step, steps, loudness]) =>
        chordPitches(chord).map((pitch): Note => [bar + step, steps, pitch, loudness]),
      ),
    ),
    lead: {
      instrument: instruments.lead,
      origin: origins.leadMelody,
      loop: melodySteps(leadMelody),
      notes: activeLayers.lead
        ? leadMelody.map(({ pitch, start, length }) => [
            start * STEPS_PER_BEAT,
            length * STEPS_PER_BEAT,
            pitch,
            0.8,
          ])
        : [],
    },
  };
}
