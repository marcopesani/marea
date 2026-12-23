import type { Hit } from "./hits";
import { type Kind, KINDS } from "./model";

/** Start and length in beats, MIDI pitch, loudness from 0 to 1: the note format of the song. */
export type Note = [start: number, length: number, pitch: number, loudness: number];

/** Each note plays its own piece of the recording: slices[i] belongs to notes[i]. */
export type VoiceSource = { type: "voice"; slices: { start: number; seconds: number }[] };
export type BeatSound = { name: Kind; source: VoiceSource; notes: Note[] };
export type Beat = { tempo: number; length: number; sounds: BeatSound[] };

export const BEATS_PER_BAR = 4;
const MIN_HITS = 3;
const PITCHES: Record<Kind, number> = { kick: 36, snare: 38, hat: 42 };

const STEPS_PER_BEAT = 4;
const STEPS_PER_BAR = STEPS_PER_BEAT * BEATS_PER_BAR;
const SLOWEST = 64;
const FASTEST = 176;
const USUAL = 108;

/** The step of each hit, counted from the first one, and how far the hit was from its step (-0.5 to 0.5). */
type Placement = { steps: number[]; misses: number[] };

/** Adds up the hits as arrows on a clock face, where one round of the clock is one step. */
function sumOnClock(hits: Hit[], turns: number[]) {
  const x = hits.reduce((sum, hit, i) => sum + hit.loudness * Math.cos(2 * Math.PI * turns[i]), 0);
  const y = hits.reduce((sum, hit, i) => sum + hit.loudness * Math.sin(2 * Math.PI * turns[i]), 0);
  return { size: Math.hypot(x, y), direction: Math.atan2(y, x) / (2 * Math.PI) };
}

/** For people who keep one speed: a grid that never moves. */
function placeOnFixedGrid(hits: Hit[], step: number): Placement {
  const turns = hits.map((hit) => hit.time / step);
  const shift = sumOnClock(hits, turns).direction;
  const placed = turns.map((turn) => Math.round(turn - shift));
  return { steps: placed.map((at) => at - placed[0]), misses: turns.map((turn, i) => turn - shift - placed[i]) };
}

const FOLLOW_TIME = 0.3;
const FOLLOW_SPEED = 0.1;
const MAX_SPEED_CHANGE = 1.15;

/** For people who slow down or speed up: each hit moves the grid a little and changes its speed a little. */
function placeOnMovingGrid(hits: Hit[], firstStep: number): Placement {
  const steps = [0];
  const misses = [0];
  let step = firstStep;
  let expected = hits[0].time;
  for (const hit of hits.slice(1)) {
    const distance = (hit.time - expected) / step;
    const moved = Math.round(distance);
    const miss = distance - moved;
    steps.push(steps.at(-1)! + moved);
    misses.push(miss);
    expected += (moved + FOLLOW_TIME * miss) * step;
    if (moved > 0) step *= 1 + (FOLLOW_SPEED * miss) / moved;
    step = Math.min(firstStep * MAX_SPEED_CHANGE, Math.max(firstStep / MAX_SPEED_CHANGE, step));
  }
  return { steps, misses };
}

/** Says how well the hits fit on these steps, for a tempo that people would beatbox. */
function rate(hits: Hit[], tempo: number, { steps, misses }: Placement) {
  // Hits that all fall on one step say nothing about the tempo.
  if (steps.at(-1) === 0) return -1;
  const total = hits.reduce((sum, hit) => sum + hit.loudness, 0);
  const shareOn = (multiple: number) =>
    hits.reduce((sum, hit, i) => sum + (steps[i] % multiple === 0 ? hit.loudness : 0), 0) / total;
  const close = (sumOnClock(hits, misses).size / total) ** 2;
  const simple = 0.55 + 0.25 * shareOn(2) + 0.12 * shareOn(STEPS_PER_BEAT);
  const danceable = Math.exp(-2 * Math.log2(tempo / USUAL) ** 2);
  const repeats = Math.max(repetition(hits, steps, STEPS_PER_BAR), repetition(hits, steps, 2 * STEPS_PER_BAR));
  return close * simple * danceable * (1 + 2 * repeats);
}

/** The share of hits that come again after this many steps. */
function repetition(hits: Hit[], steps: number[], period: number) {
  const played = new Set(hits.map((hit, i) => `${steps[i]} ${hit.kind}`));
  const last = Math.max(...steps);
  const tried = hits.flatMap((hit, i) => (steps[i] + period <= last ? [`${steps[i] + period} ${hit.kind}`] : []));
  return tried.length < MIN_HITS ? 0 : tried.filter((hit) => played.has(hit)).length / tried.length;
}

/** The tempo that explains the hits best, then corrected with a straight line through them. */
function findTempo(hits: Hit[]) {
  let best = { score: -Infinity, tempo: USUAL, steps: hits.map(() => 0) };
  for (let tempo = SLOWEST; tempo <= FASTEST; tempo += 0.5) {
    for (const place of [placeOnFixedGrid, placeOnMovingGrid]) {
      const placement = place(hits, 60 / tempo / STEPS_PER_BEAT);
      const score = rate(hits, tempo, placement);
      if (score > best.score) best = { score, tempo, steps: placement.steps };
    }
  }
  const { steps } = best;
  const meanStep = steps.reduce((sum, step) => sum + step, 0) / steps.length;
  const meanTime = hits.reduce((sum, hit) => sum + hit.time, 0) / hits.length;
  const slope =
    steps.reduce((sum, step, i) => sum + (step - meanStep) * (hits[i].time - meanTime), 0) /
    steps.reduce((sum, step) => sum + (step - meanStep) ** 2, 0);
  return { tempo: 60 / slope / STEPS_PER_BEAT, steps };
}

/** Hits that share a step go half a step apart, so a fast roll keeps all its hits. */
function separate(steps: number[]) {
  let last = -Infinity;
  return steps.map((step) => (last = Math.max(step, last + 0.5)));
}

/**
 * Writes the hits as notes, with the first hit on beat 0: `aligned` has each note on its
 * sixteenth of a beat, `played` keeps the time of the person. Both have the same tempo and length.
 */
export function toBeats(hits: Hit[]): { aligned: Beat; played: Beat } | undefined {
  if (hits.length < MIN_HITS) return undefined;
  const { tempo, steps } = findTempo(hits);
  const inBeats = (seconds: number) => (seconds * tempo) / 60;
  const alignedSteps = separate(steps);
  const length = (Math.floor(alignedSteps.at(-1)! / STEPS_PER_BAR) + 1) * BEATS_PER_BAR;

  const write = (starts: number[]): Beat => {
    const notes = hits.map((hit, i) => ({
      kind: hit.kind,
      slice: { start: hit.time, seconds: hit.length },
      note: [starts[i], inBeats(hit.length), PITCHES[hit.kind], hit.loudness] as Note,
    }));
    const sounds = KINDS.map((name) => {
      const own = notes.filter(({ kind }) => kind === name);
      return {
        name,
        source: { type: "voice" as const, slices: own.map(({ slice }) => slice) },
        notes: own.map(({ note }) => note),
      };
    });
    return { tempo, length, sounds: sounds.filter((sound) => sound.notes.length) };
  };
  return {
    aligned: write(alignedSteps.map((step) => step / STEPS_PER_BEAT)),
    played: write(hits.map((hit) => inBeats(hit.time - hits[0].time))),
  };
}
