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

/** Places the hits on a grid of sixteenths at this tempo, and says how well they fit. */
function tryTempo(hits: Hit[], tempo: number) {
  const step = 60 / tempo / STEPS_PER_BEAT;
  const total = hits.reduce((sum, hit) => sum + hit.loudness, 0);
  const angles = hits.map((hit) => (2 * Math.PI * hit.time) / step);
  const x = hits.reduce((sum, hit, i) => sum + hit.loudness * Math.cos(angles[i]), 0) / total;
  const y = hits.reduce((sum, hit, i) => sum + hit.loudness * Math.sin(angles[i]), 0) / total;
  const shift = Math.atan2(y, x) / (2 * Math.PI);

  const placed = hits.map((hit) => Math.round(hit.time / step - shift));
  const steps = placed.map((at) => at - placed[0]);
  // Hits that all fall on one step say nothing about the tempo.
  if (steps.at(-1) === 0) return { steps, score: -1 };
  const shareOn = (multiple: number) =>
    hits.reduce((sum, hit, i) => sum + (steps[i] % multiple === 0 ? hit.loudness : 0), 0) / total;
  const simple = 0.55 + 0.25 * shareOn(2) + 0.12 * shareOn(STEPS_PER_BEAT);
  const danceable = Math.exp(-2 * Math.log2(tempo / USUAL) ** 2);
  const repeats = Math.max(repetition(hits, steps, STEPS_PER_BAR), repetition(hits, steps, 2 * STEPS_PER_BAR));
  return { steps, score: (x * x + y * y) * simple * danceable * (1 + 2 * repeats) };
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
    const result = tryTempo(hits, tempo);
    if (result.score > best.score) best = { ...result, tempo };
  }
  const { steps } = best;
  const meanStep = steps.reduce((sum, step) => sum + step, 0) / steps.length;
  const meanTime = hits.reduce((sum, hit) => sum + hit.time, 0) / hits.length;
  const slope =
    steps.reduce((sum, step, i) => sum + (step - meanStep) * (hits[i].time - meanTime), 0) /
    steps.reduce((sum, step) => sum + (step - meanStep) ** 2, 0);
  return { tempo: 60 / slope / STEPS_PER_BEAT, lastStep: Math.max(...steps) };
}

/**
 * Writes the hits as notes. The first hit is beat 0, and each note keeps its real time:
 * the tempo only decides how long the loop is.
 */
export function toBeat(hits: Hit[]): Beat | undefined {
  if (hits.length < MIN_HITS) return undefined;
  const { tempo, lastStep } = findTempo(hits);
  const toBeats = (seconds: number) => (seconds * tempo) / 60;
  const sounds = KINDS.map((name) => {
    const own = hits.filter((hit) => hit.kind === name);
    return {
      name,
      source: { type: "voice" as const, slices: own.map((hit) => ({ start: hit.time, seconds: hit.length })) },
      notes: own.map((hit): Note => [
        toBeats(hit.time - hits[0].time),
        toBeats(hit.length),
        PITCHES[name],
        hit.loudness,
      ]),
    };
  });
  const bars = Math.floor(lastStep / STEPS_PER_BAR) + 1;
  return { tempo, length: bars * BEATS_PER_BAR, sounds: sounds.filter((sound) => sound.notes.length) };
}
