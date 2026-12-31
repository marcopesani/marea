import { expect, test } from "vitest";
import { createSpeechDetector } from "./speech";

/** Gives the detector [level, milliseconds] pieces and lists when speech starts and ends. */
function changes(pieces: [number, number][]) {
  const detect = createSpeechDetector();
  const found: { atMs: number; speaking: boolean; startMs?: number }[] = [];
  let nowMs = 0;
  let before = false;
  for (const [level, length] of pieces) {
    for (const end = nowMs + length; nowMs < end; nowMs += 25) {
      const { speaking, startMs } = detect(level, nowMs);
      if (speaking !== before) found.push({ atMs: nowMs, speaking, startMs });
      before = speaking;
    }
  }
  return found;
}

test("Given a quiet room, when a person speaks with short pauses, then it is one sentence with its true start", () => {
  const [start, end, ...more] = changes([[0.002, 1000], [0.1, 600], [0.002, 400], [0.1, 600], [0.002, 2000]]);
  expect(start).toEqual({ atMs: 1050, speaking: true, startMs: 1000 });
  expect(end.speaking).toBe(false);
  expect(end.atMs).toBeGreaterThan(3200);
  expect(end.atMs).toBeLessThan(3400);
  expect(more).toEqual([]);
});

test("Given a click, when it is shorter than a word, then nobody speaks", () => {
  expect(changes([[0.002, 1000], [0.5, 25], [0.002, 1000]])).toEqual([]);
});

test("Given music that leaks into the microphone, when a louder voice comes, then only the voice counts", () => {
  const found = changes([[0.008, 3000], [0.02, 1000], [0.1, 500], [0.008, 1500]]);
  expect(found.map(({ speaking, startMs }) => [speaking, startMs])).toEqual([[true, 4000], [false, undefined]]);
});

test("Given a noise that never stops, when it goes on for long, then the music can come back", () => {
  expect(changes([[0.002, 1000], [0.1, 30000]]).map(({ speaking }) => speaking)).toEqual([true, false]);
});
