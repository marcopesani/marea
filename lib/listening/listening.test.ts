import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { type Beat, toBeats } from "./beat";
import { findHits, type Hit } from "./hits";
import { SAMPLE_RATE } from "./spectrum";

const WAV_HEADER_BYTES = 44;
const wav = readFileSync(new URL("./fixtures/beat.wav", import.meta.url));
const recording = Float32Array.from(
  new Int16Array(wav.buffer.slice(wav.byteOffset + WAV_HEADER_BYTES, wav.byteOffset + wav.length)),
  (sample) => sample / 32768,
);

/** Written by the people who made the dataset, see training/README.md. */
const annotated = [
  [0.143, "hat"],
  [0.274, "hat"],
  [0.957, "snare"],
  [1.488, "hat"],
  [1.616, "hat"],
  [2.292, "kick"],
  [2.785, "hat"],
  [2.912, "hat"],
  [3.588, "snare"],
  [4.093, "hat"],
] as const;

function expectAnnotatedHits(hits: Hit[]) {
  expect(hits.map((hit) => hit.kind)).toEqual(annotated.map(([, kind]) => kind));
  hits.forEach((hit, i) => expect(Math.abs(hit.time - annotated[i][0])).toBeLessThan(0.02));
}

let seed = 1;
/** The same numbers on every run, from -1 to 1. */
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

const hit = (time: number, kind: Hit["kind"]): Hit => ({ time, kind, length: 0.1, loudness: 1 });

describe("finding hits", () => {
  test("a real beat: every hit, with the right name, and nothing more", () => {
    expectAnnotatedHits(findHits(recording));
  });

  test("a quiet recording gives the same hits", () => {
    expectAnnotatedHits(findHits(recording.map((sample) => sample / 20)));
  });

  test.each([
    ["silence", () => 0],
    ["room noise", () => random() * 0.002],
  ])("%s gives no beat", (_, sample) => {
    expect(toBeats(findHits(Float32Array.from({ length: 3 * SAMPLE_RATE }, sample)))).toBeUndefined();
  });
});

/** The starts of all notes in sixteenths of a beat, in the order they play. */
const startSteps = ({ sounds }: Beat) =>
  sounds.flatMap(({ notes }) => notes.map(([start]) => start * 4)).sort((a, b) => a - b);

const bar = ["kick", "hat", "snare", "hat", "kick", "kick", "snare", "hat"] as const;

describe("writing notes", () => {
  test("as played: each note plays at the time of its hit, also when it is not on a grid", () => {
    const hits = [hit(0.4, "kick"), hit(0.93, "snare"), hit(1.31, "hat"), hit(1.62, "kick"), hit(2.19, "snare")];
    const beat = toBeats(hits)!.played;
    const played = beat.sounds.flatMap(({ name, notes }) =>
      notes.map(([start]) => ({ name, time: hits[0].time + (start * 60) / beat.tempo })),
    );
    played.sort((a, b) => a.time - b.time);
    expect(played.map(({ name }) => name)).toEqual(hits.map(({ kind }) => kind));
    played.forEach(({ time }, i) => expect(time).toBeCloseTo(hits[i].time, 6));
  });

  test("on the beat: human timing at 95 beats per minute becomes even eighths, in a loop of 8 beats", () => {
    const hits = [...bar, ...bar].map((kind, i) => hit((i * 30) / 95 + random() * 0.02, kind));
    const { aligned } = toBeats(hits)!;
    expect(Math.abs(aligned.tempo - 95)).toBeLessThan(2);
    expect(startSteps(aligned)).toEqual(hits.map((_, i) => i * 2));
    expect(aligned.length).toBe(8);
  });

  test("on the beat: a person who slows down from 110 to 90 beats per minute still gets even eighths", () => {
    let time = 0;
    const hits = Array.from({ length: 48 }, (_, i) => {
      const now = hit(time, bar[i % bar.length]);
      time += 30 / (110 - (20 * i) / 47);
      return now;
    });
    expect(startSteps(toBeats(hits)!.aligned)).toEqual(hits.map((_, i) => i * 2));
  });

  test("on the beat: each note still plays the piece of its own hit", () => {
    const hits = [...bar, ...bar].map((kind, i) => hit((i * 30) / 95 + random() * 0.02, kind));
    for (const { source, notes } of toBeats(hits)!.aligned.sounds) {
      notes.forEach(([start], i) => expect(source.slices[i].start).toBe(hits[start * 2].time));
    }
  });

  test("fewer than 3 hits give no beat", () => {
    expect(toBeats([hit(0, "kick"), hit(0.5, "snare")])).toBeUndefined();
  });

  test("a very fast roll keeps every hit at its own moment", () => {
    const { aligned } = toBeats([hit(0, "hat"), hit(0.055, "hat"), hit(0.11, "hat")])!;
    expect(aligned.tempo).toBeGreaterThan(0);
    expect(new Set(startSteps(aligned)).size).toBe(3);
  });
});
