/** [start, length, pitch, loudness]: beats, beats, MIDI note number, 0 to 1. */
export type Note = [number, number, number, number];

/** A value moved by a signal: base + amount * signal, where a signal goes from 0 to 1. */
export type Moved = { base: number; signal: string; amount: number } & Record<string, unknown>;
export type Value = number | string | Moved;

/** A synth, an effect or a scene object: a type from the catalogue and its values. */
export type Settings = { type: string } & Record<string, Value>;
export type Module = Settings & { id: string };

export type Sound = { name: string; source: Settings; notes: Note[] };

type Strip = { id: string; level: number | Moved; mute: boolean; chain: Module[] };
export type Track = Strip & {
  kind: "track";
  name: string;
  /** Who made the notes. */
  from: "voice" | "llm";
  /** Loop length in beats, always counted from beat 0 of the song. */
  length: number;
  sounds: Sound[];
  /** Bus id to amount. */
  sends: Record<string, number | Moved>;
};
export type Bus = Strip & { kind: "bus" };
export type Master = Strip & { kind: "master" };
export type Channel = Track | Bus | Master;

/** `bars` says how long the value takes to arrive after a change. */
export type Mood = { value: number; bars: number };

export type Song = {
  format: 1;
  tempo: number;
  beatsPerBar: number;
  swing: number;
  key: string;
  /** Chord symbols, with "|" between the bars: "Am | F | C | G". Empty if nobody wrote it. */
  harmony: string;
  direction: string;
  moods: Record<string, Mood>;
  channels: Channel[];
  scene: Module[];
};
