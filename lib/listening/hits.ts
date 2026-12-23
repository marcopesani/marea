import { type Kind, KINDS, startProbabilities } from "./model";
import { HOP, SAMPLE_RATE, spectrum } from "./spectrum";

/** One mouth sound. Times are in seconds, loudness goes from 0 to 1. */
export type Hit = { time: number; length: number; loudness: number; kind: Kind };

const CERTAINTY = 0.6;
/** Two hits are at least this far apart (53 ms). */
const MIN_GAP = 10;
/** A hit ends when it falls to this part of its own peak. */
const ENDED = 0.06;
/** The peak of a hit comes in its first 64 ms. */
const PEAK_FRAMES = 12;

function findStarts(probabilities: Float32Array[]) {
  const starts: number[] = [];
  const any = probabilities.map((frame) => 1 - frame.reduce((none, p) => none * (1 - p), 1));
  any.forEach((p, t) => {
    const isPeak = p >= CERTAINTY && p === Math.max(...any.slice(Math.max(0, t - 4), t + 5));
    if (isPeak && t - (starts.at(-1) ?? -MIN_GAP) >= MIN_GAP) starts.push(t);
  });
  return starts;
}

function kindAt(probabilities: Float32Array[], start: number): Kind {
  const near = probabilities.slice(Math.max(0, start - 1), start + 2);
  const scores = KINDS.map((_, kind) => near.reduce((sum, frame) => sum + frame[kind], 0));
  return KINDS[scores.indexOf(Math.max(...scores))];
}

function levels(samples: Float32Array) {
  return Array.from({ length: Math.ceil(samples.length / HOP) }, (_, frame) => {
    const block = samples.subarray(frame * HOP, (frame + 1) * HOP);
    return Math.sqrt(block.reduce((sum, x) => sum + x * x, 0) / block.length);
  });
}

/** Finds every mouth sound in a mono recording at SAMPLE_RATE. */
export function findHits(samples: Float32Array): Hit[] {
  const probabilities = startProbabilities(spectrum(samples));
  const level = levels(samples);
  const starts = findStarts(probabilities);

  const hits = starts.map((start, i) => {
    const body = level.slice(start, starts[i + 1] ?? level.length);
    const peak = Math.max(...body.slice(0, PEAK_FRAMES));
    const end = body.findIndex((value, at) => at > body.indexOf(peak) && value < peak * ENDED);
    const seconds = ((end < 0 ? body.length : end) * HOP) / SAMPLE_RATE;
    return { time: (start * HOP) / SAMPLE_RATE, length: seconds, loudness: peak, kind: kindAt(probabilities, start) };
  });
  const loudest = Math.max(...hits.map((hit) => hit.loudness));
  return hits.map((hit) => ({ ...hit, loudness: hit.loudness / loudest }));
}
