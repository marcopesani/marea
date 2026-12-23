import { describe, expect, test } from "vitest";
import { startSongs, rules } from "@/app/spikes/models/songs";
import type { Module, Track } from "./song";

const song = startSongs.small;
const track = (from: typeof song, id: string) => from.channels.find((one) => one.id === id) as Track;
const part = (list: Module[], id: string) => list.find((one) => one.id === id);

describe("operations", () => {
  test("a broken operation is dropped and the others are applied", () => {
    const { song: next, refused } = rules.apply(song, [
      { op: "change", at: "tempo", to: 120 },
      { op: "change", at: "guitar/length", to: 8 },
      { op: "explode", at: "bass" },
      { op: "add", at: "bass/chain", value: { type: "echo", time: 1 } },
    ]);
    expect(next.tempo).toBe(120);
    expect(part(track(next, "bass").chain, "echo")).toMatchObject({ type: "echo", time: 1, feedback: 0.35 });
    expect(refused).toHaveLength(2);
    expect(song.tempo).toBe(96);
  });

  test("a number outside the limits moves to the nearest limit", () => {
    const { song: next } = rules.apply(song, [
      { op: "change", at: "tempo", to: 400 },
      { op: "add", at: "bass/chain", value: { type: "echo", feedback: 5 } },
    ]);
    expect(next.tempo).toBe(190);
    expect(part(track(next, "bass").chain, "echo")?.feedback).toBe(0.9);
  });

  test("the address of a new part can end with its name", () => {
    const openhat = { source: { type: "metal" }, notes: [[0.5, 0.2, 80, 0.5]] };
    const { song: next, refused } = rules.apply(song, [
      { op: "add", at: "scene/rain", value: { type: "particles" } },
      { op: "add", at: "drums/sounds/openhat", value: openhat },
    ]);
    expect(refused).toEqual([]);
    expect(part(next.scene, "rain")?.type).toBe("particles");
    expect(track(next, "drums").sounds.at(-1)?.name).toBe("openhat");
  });

  test("a part of the scene can be reached by its id alone", () => {
    const { song: next, refused } = rules.apply(song, [{ op: "change", at: "sky/top", to: "#062a44" }]);
    expect(refused).toEqual([]);
    expect(part(next.scene, "sky")?.top).toBe("#062a44");
  });

  test("an unknown type is refused and the old part stays", () => {
    const { song: next, refused } = rules.apply(song, [
      { op: "change", at: "keys/sounds/keys/source", to: { type: "orchestra" } },
      { op: "add", at: "scene", value: { type: "castle" } },
    ]);
    expect(next).toEqual(song);
    expect(refused).toHaveLength(2);
  });

  test("a ninth track is refused", () => {
    const add = (id: string) => ({ op: "add", at: "channels", value: { ...track(song, "bass"), id } });
    const { song: next, refused } = rules.apply(song, ["a", "b", "c", "d", "e", "f"].map(add));
    expect(next.channels.filter(({ kind }) => kind === "track")).toHaveLength(8);
    expect(refused).toHaveLength(1);
  });

  test("the master cannot be removed", () => {
    expect(rules.apply(song, [{ op: "remove", at: "master" }]).song).toEqual(song);
  });

  test("two parts with the same type get different ids", () => {
    const echo = { op: "add", at: "bass/chain", value: { type: "echo" } };
    const { song: next } = rules.apply(song, [echo, echo]);
    expect(track(next, "bass").chain.map(({ id }) => id)).toEqual(["echo", "echo-2"]);
  });

  test("a track can be replaced by a new one with the same id", () => {
    const { song: next, refused } = rules.apply(song, [
      { op: "remove", at: "bass" },
      { op: "add", at: "channels", value: { ...track(song, "bass"), length: 8 } },
    ]);
    expect(refused).toEqual([]);
    expect(track(next, "bass").length).toBe(8);
  });
});

describe("signals and links", () => {
  const dip = { base: 0, signal: "hits", amount: -9, from: "drums", sound: "kick" };
  const sidechained = rules.apply(song, [
    { op: "add", at: "bass/chain", value: { type: "volume", db: dip } },
  ]).song;

  test("the level of a track can follow a signal", () => {
    const { song: next, refused } = rules.apply(song, [
      { op: "change", at: "bass/level", to: { base: 1, signal: "wave", amount: 9 } },
    ]);
    expect(refused).toEqual([]);
    expect(track(next, "bass").level).toMatchObject({ base: 1, signal: "wave", amount: 2 });
  });

  test("removing a track puts what followed it back to its base value", () => {
    expect(part(track(sidechained, "bass").chain, "volume")?.db).toMatchObject({ signal: "hits" });
    const { song: next } = rules.apply(sidechained, [{ op: "remove", at: "drums" }]);
    expect(part(track(next, "bass").chain, "volume")?.db).toBe(0);
    expect(part(next.scene, "sun")?.size).toBe(0.3);
  });

  test("removing a bus removes the sends to it", () => {
    const { song: next } = rules.apply(song, [{ op: "remove", at: "room" }]);
    expect(track(next, "keys").sends).toEqual({});
  });

  test("an answer can use a mood value before it creates it", () => {
    const { song: next } = rules.apply(song, [
      { op: "change", at: "scene/sky/darkness", to: { base: 0, signal: "mood", amount: 1, name: "storm" } },
      { op: "add", at: "moods/storm", value: { value: 0.8, bars: 4 } },
    ]);
    expect(part(next.scene, "sky")?.darkness).toMatchObject({ signal: "mood", name: "storm" });
    const { song: after } = rules.apply(next, [{ op: "remove", at: "moods/storm" }]);
    expect(part(after.scene, "sky")?.darkness).toBe(0);
  });
});
