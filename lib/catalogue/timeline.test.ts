import { expect, test } from "vitest";
import { startSongs } from "@/app/spikes/models/songs";
import { momentAt, nextBar, untilNote, valueAt } from "./timeline";

const song = startSongs.small;
const storm = { base: 10, signal: "mood", amount: 100, name: "storm" };

test("a mood value travels to its new value in the bars that it asks for", () => {
  const calm = nextBar({ ...song, moods: { storm: { value: 0.2, bars: 0 } } }, 0, 0);
  const rough = nextBar({ ...song, moods: { storm: { value: 0.8, bars: 4 } } }, 4, 0, calm);
  // A later bar of the same song must not start the movement again.
  const later = nextBar(rough.song, 12, 0, rough);
  const at = (beat: number) => valueAt(storm, momentAt(later, beat));
  expect([at(4), at(12), at(20), at(24)]).toEqual([30, 60, 90, 90].map((value) => expect.closeTo(value)));
});

test("a value that follows the kick dips on each kick and comes back", () => {
  const bar = nextBar(song, 0, 0);
  const db = { base: 0, signal: "hits", amount: -9, from: "drums", sound: "kick", fall: 0.5 };
  const at = (beat: number) => valueAt(db, momentAt(bar, beat));
  expect([at(0), at(0.25), at(1), at(4)]).toEqual([-9, -4.5, 0, -9].map((value) => expect.closeTo(value)));
});

test("a loop is counted from beat 0 of the song", () => {
  expect(untilNote(1, 6, 6)).toBe(1);
  expect(untilNote(1, 6, 13)).toBe(0);
  expect(untilNote(1 / 3, 1, 7 + 1 / 3)).toBe(0);
});

test("a moved value stays inside the limits of its parameter", () => {
  const bar = nextBar(song, 0, 0);
  const wave = { base: 0.8, signal: "wave", amount: 0.9, beats: 4, shape: "sine" };
  expect(valueAt(wave, momentAt(bar, 2), { min: 0, max: 0.9 })).toBe(0.9);
});
