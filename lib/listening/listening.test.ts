import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { toBeat } from "./beat";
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
    expect(toBeat(findHits(Float32Array.from({ length: 3 * SAMPLE_RATE }, sample)))).toBeUndefined();
  });
});

describe("writing notes", () => {
  test("each note plays at the time of its hit, also when it is not on a grid", () => {
    const hits = [hit(0.4, "kick"), hit(0.93, "snare"), hit(1.31, "hat"), hit(1.62, "kick"), hit(2.19, "snare")];
    const beat = toBeat(hits)!;
    const played = beat.sounds.flatMap(({ name, notes }) =>
      notes.map(([start]) => ({ name, time: hits[0].time + (start * 60) / beat.tempo })),
    );
    played.sort((a, b) => a.time - b.time);
    expect(played.map(({ name }) => name)).toEqual(hits.map(({ kind }) => kind));
    played.forEach(({ time }, i) => expect(time).toBeCloseTo(hits[i].time, 6));
  });

  test("two bars at 95 beats per minute with human timing close after 8 beats", () => {
    const bar = ["kick", "hat", "snare", "hat", "kick", "kick", "snare", "hat"] as const;
    const hits = [...bar, ...bar].map((kind, i) => hit((i * 30) / 95 + random() * 0.02, kind));
    const beat = toBeat(hits)!;
    expect(Math.abs(beat.tempo - 95)).toBeLessThan(2);
    expect(beat.length).toBe(8);
  });

  test("fewer than 3 hits give no beat", () => {
    expect(toBeat([hit(0, "kick"), hit(0.5, "snare")])).toBeUndefined();
  });

  test("a very fast roll still gives a beat that can play", () => {
    const beat = toBeat([hit(0, "hat"), hit(0.055, "hat"), hit(0.11, "hat")])!;
    expect(beat.tempo).toBeGreaterThan(0);
    expect(Number.isFinite(beat.length)).toBe(true);
  });
});
