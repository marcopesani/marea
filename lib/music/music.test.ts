import { describe, expect, test } from "vitest";
import { rules, startSongs } from "@/app/spikes/models/songs";
import type { Note, Song, Track } from "@/lib/core/song";
import { chordAt, chordOf, harmonyOf, mod12, nameOf, pitchOf, voicings } from "./chords";
import { compile } from "./compile";
import { chordsFor } from "./ear";
import { lineOf, textOf } from "./notation";

const place = { harmony: harmonyOf("Am | F | C | G", 4), beatsPerBar: 4, length: 16, hasBass: true, isBass: false };
const change = (at: string, to: unknown) => ({ op: "change", at, to });
const made = (song: Song, ...operations: unknown[]) => compile(song, operations, rules.apply);
const notesOf = (song: Song, id: string, name = id) =>
  (song.channels.find((one) => one.id === id) as Track).sounds.find((one) => one.name === name)!.notes;
const starts = (notes: Note[]) => notes.map(([start]) => start);
const newTrack = (id: string, notes: string, more = {}) => ({
  op: "add",
  at: "channels",
  value: { id, name: id, length: 16, sounds: [{ name: id, source: { type: "synth" }, notes }], ...more },
});

describe("chords", () => {
  test.each([
    ["Am9", "A C E G B"],
    ["F#m7b5", "F# A C E"],
    ["Dbmaj7#11", "C# F Ab C G"],
    ["G7sus4", "G D F C"],
    ["E7alt", "E Ab B D G C"],
    ["C6/9", "C E G A D"],
    ["Bdim7", "B D F Ab"],
  ])("%s has the notes %s", (symbol, tones) => {
    const names = chordOf(symbol)!.tones.map((tone) => nameOf(tone).replace(/-?\d+$/, ""));
    expect(names.toSorted()).toEqual(tones.split(" ").toSorted());
  });

  test("a slash chord keeps its own bass", () => {
    expect(chordOf("F/A")).toMatchObject({ root: 5, bass: 9 });
  });

  test("two chords share a bar, and a wrong symbol is reported", () => {
    const harmony = harmonyOf("Dm7 G7 | Hello", 4);
    expect(chordAt(harmony, 3).chord.symbol).toBe("G7");
    expect(harmony.unknown).toEqual(["Hello"]);
  });

  test("voicings have no semitone between neighbours, say the third, and move little", () => {
    const harmony = harmonyOf("Bbmaj7 | Am9 | Dm9 | Fmaj7 | Em9 | Cmaj9 | G7b9", 4);
    const chords = voicings(harmony, 4, 62, true);
    chords.forEach((voicing, index) => {
      voicing.slice(1).forEach((pitch, i) => expect(pitch - voicing[i]).toBeGreaterThan(1));
      expect(voicing.map(mod12)).toContain(harmony.chords[index].chord.tones[1]);
    });
    const jumps = chords.slice(1).map((voicing, i) => Math.abs(voicing.at(-1)! - chords[i].at(-1)!));
    expect(Math.max(...jumps)).toBeLessThanOrEqual(4);
  });
});

describe("lines", () => {
  test("names, silence and loudness become notes", () => {
    const { notes } = lineOf("C4:1! -:.5 E4+G4:.5?", { ...place, length: 4 }, false);
    expect(notes.slice(0, 3)).toEqual([[0, 1, 60, 0.95], [1.5, 0.5, 64, 0.42], [1.5, 0.5, 67, 0.42]]);
  });

  test("a one-bar pattern of degrees follows all the chords", () => {
    const { notes } = lineOf("1:4", { ...place, isBass: true }, false);
    expect(notes.map(([, , pitch]) => nameOf(pitch))).toEqual(["A1", "F1", "C2", "G1"]);
  });

  test("a bar that is half a beat too long does not push the next bar", () => {
    const { notes, length } = lineOf("A4:2 B4:2.5 | C5:4 | D5:4 | E5:4", place, false);
    expect(starts(notes)).toEqual([0, 2, 4, 8, 12]);
    expect(notes[1][1]).toBe(2);
    expect(length).toBe(16);
  });

  test("the same chord twice at the same moment is played one after the other", () => {
    const { notes } = lineOf("@0.5 A3:2.5 @0.5 A3:1", { ...place, length: 4 }, false);
    expect(starts(notes)).toEqual([0.5, 3]);
  });

  test("a drum bar with one sign too many keeps its groove", () => {
    const { notes, length } = lineOf("X...X...X...X....", { ...place, length: 4 }, true);
    expect(starts(notes)).toEqual([0, 1, 2, 3]);
    expect(length).toBe(4);
  });

  test("signs of the grid between words are hits", () => {
    const { notes, problems } = lineOf("@3 X. | -:4 | @1 o:.25 | -:4", place, true);
    expect(notes.map(([start, , , loudness]) => [start, loudness])).toEqual([[3, 0.95], [9, 0.42]]);
    expect(problems).toEqual([]);
  });

  test("a note after a long silence in one bar still sounds", () => {
    const { notes } = lineOf("-:12.5 E6:.25 -:.25 | -:16", { ...place, length: 32 }, false);
    expect(starts(notes)).toEqual([12.5]);
  });

  test.each([["E5:4 |", false], ["x...x...x...x...|", true]])("%s for nine bars ends with the eight bars of the harmony", (bar, isDrum) => {
    const eight = { ...place, harmony: harmonyOf("Am | F | C | G | Am | F | C | E7", 4) };
    expect(lineOf(bar.repeat(9), eight, isDrum).length).toBe(32);
  });

  test("a word that is not music is reported and the others play", () => {
    const { notes, problems } = lineOf("A4:1 hello C5:1", { ...place, length: 4 }, false);
    expect(starts(notes)).toEqual([0, 1]);
    expect(problems).toHaveLength(1);
  });

  test("a part that is written as a line and read again is the same", () => {
    const keys = notesOf(startSongs.small, "keys");
    const { notes } = lineOf(textOf(keys, 16, 4, false), place, false);
    const place3 = ([start, length, pitch]: Note) => [start, length, pitch];
    expect(notes.map(place3)).toEqual(keys.map(place3));
  });
});

describe("the arranger", () => {
  test("drums that change one by one share the longest loop, and no drum stops", () => {
    const { song } = made(
      startSongs.small,
      change("drums/sounds/kick/notes", "X...X...X...X..."),
      change("drums/sounds/hat/notes", "x...x...x...x...|x...x...x...x.x."),
    );
    expect(starts(notesOf(song, "drums", "kick"))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(starts(notesOf(song, "drums", "snare"))).toEqual([1, 3, 5, 7]);
  });

  test("old tracks follow new chords", () => {
    const { song } = made(startSongs.small, change("harmony", "Dm | Gm | A7 | Dm"));
    const harmony = harmonyOf(song.harmony, 4);
    const wrong = [...notesOf(song, "keys"), ...notesOf(song, "bass")].filter(
      ([start, , pitch]) => !chordAt(harmony, start).chord.tones.includes(mod12(pitch)),
    );
    expect(wrong).toEqual([]);
  });

  test("a melody from a voice never changes, also when the chords fight with it", () => {
    const melody = "C5:4 | C5:4 | C5:4 | C5:4";
    const before = made(startSongs.empty, change("harmony", "C | C | C | C"), newTrack("sung", melody, { from: "voice" })).song;
    const { song } = made(before, change("harmony", "Gmaj7 | B7 | Gmaj7 | B7"));
    expect(notesOf(song, "sung")).toEqual(notesOf(before, "sung"));
  });

  test("a long note that fights with its chord moves, a short passing note stays", () => {
    const { song } = made(startSongs.small, newTrack("lead", "F4:4 | F4:4 | E4:.5 F4:.5 G4:3 | G4:4"));
    expect(notesOf(song, "lead").map(([, , pitch]) => nameOf(pitch))).toEqual(["E4", "F4", "E4", "F4", "G4", "G4"]);
  });

  test("a new chord leaves out the note that rubs against the melody above it", () => {
    const { song } = made(
      startSongs.empty,
      change("harmony", "Fmaj7"),
      newTrack("chords", "F3+A3+C4+E4:4", { length: 4 }),
      newTrack("lead", "F5:4", { length: 4 }),
    );
    expect(notesOf(song, "chords").map(([, , pitch]) => nameOf(pitch))).toEqual(["F3", "A3", "C4"]);
    expect(notesOf(song, "lead").map(([, , pitch]) => nameOf(pitch))).toEqual(["F5"]);
  });

  test("the flat ninth of a dominant chord stays over its root", () => {
    const { song } = made(
      startSongs.empty,
      change("harmony", "E7b9"),
      newTrack("bass", "E2:4", { length: 4 }),
      newTrack("chords", "G#3+D4+F4:4", { length: 4 }),
    );
    expect(notesOf(song, "chords")).toHaveLength(3);
  });

  test("old chords stay as they are under a new melody that rubs against them", () => {
    const before = made(startSongs.empty, change("harmony", "Fmaj7"), newTrack("chords", "F3+A3+C4+E4:4", { length: 4 })).song;
    const { song } = made(before, newTrack("lead", "F5:4", { length: 4 }));
    expect(notesOf(song, "chords")).toEqual(notesOf(before, "chords"));
  });

  test("a position in the scene finds the part with that place", () => {
    const { song, refused } = made(startSongs.small, change("scene/0/top", "#062a44"));
    expect(refused).toEqual([]);
    expect(song.scene[0].top).toBe("#062a44");
  });

  test("an answer that is only broken operations changes nothing", () => {
    const { song } = made(startSongs.small, null, "text", { op: "explode", at: "bass" }, { op: "change" });
    expect(song).toEqual(startSongs.small);
  });
});

test("the chords for a sung melody contain its long notes", () => {
  const melody: Note[] = [["G4", 0], ["B4", 4], ["C5", 8], ["F#4", 12], ["G4", 16]].map(([name, start]) => [
    Number(start), 4, pitchOf(String(name))!, 0.8,
  ]);
  chordsFor(melody, 20, 4).forEach((bar, index) => {
    const [best] = bar.split(" or ");
    expect(chordOf(best)!.tones).toContain(mod12(melody[index][2]));
  });
});
