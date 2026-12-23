import type { Entry } from "@/lib/core/entry";
import type { ToneAudioNode } from "tone";

export type Settings = Record<string, number | string>;

/** Anything Tone.js lets us move at an exact time. */
export type LiveParam = {
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
};

export type Source = {
  output: ToneAudioNode;
  play(pitch: number, seconds: number, time: number, loudness: number): void;
  dispose(): void;
};
export type SourceEntry = Entry & {
  build(): Promise<{ default: (settings: Settings) => Source }>;
};

export type Effect = {
  input: ToneAudioNode;
  output: ToneAudioNode;
  /** One for each parameter marked `live` in the entry. */
  live: Record<string, LiveParam>;
  dispose(): void;
};
export type EffectEntry = Entry & {
  build(): Promise<{ default: (settings: Settings) => Effect }>;
};

/** What a signal can ask about the song at a moment. */
export type Moment = {
  beat: number;
  /** Beats since the last note of a track, or of one of its sounds. */
  sinceHit(track: string, sound: string): number;
  mood(name: string): number;
};
export type SignalEntry = Entry & {
  /** From 0 to 1. */
  at(settings: Record<string, unknown>, moment: Moment): number;
};

export type Picture = {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  beat: number;
};
export type SceneEntry = Entry & {
  build(): Promise<{ default: (settings: Settings, picture: Picture) => void }>;
};
