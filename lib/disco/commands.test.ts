import { describe, expect, test } from "vitest";
import { parseText } from "./commands";
import { BARE_SONG, DISCO_SONG } from "./song";

const parse = (text: string) => parseText(text, DISCO_SONG);
const patchOf = (text: string) => parse(text)?.patch;

describe("Given a prompt with one wish, when it is parsed, then only that value is in the patch", () => {
  test.each([
    ["Add chords", { activeLayers: { harmony: true } }],
    ["Give it a disco feel", { style: "disco" }],
    ["Make the chords sound more like an organ", { instruments: { harmony: "organ" } }],
    ["Change the keyboard sound to a classic house piano", { instruments: { harmony: "piano" } }],
    ["Make the bassline more live", { instruments: { bass: "finger bass" } }],
    ["Make the lead a flute", { instruments: { lead: "flute" } }],
    ["Take the bass out", { activeLayers: { bass: false } }],
    ["mute the hi-hats", { instruments: { percussion: { hats: false } } }],
    ["set the tempo to 126", { bpm: 126 }],
    ["go 900 bpm", { bpm: 180 }],
    ["a bit faster", { bpm: 128 }],
  ])("%s", (text, patch) => expect(patchOf(text)).toEqual(patch));
});

describe("Given chords in many spellings, when they are parsed, then each bar has one chord", () => {
  const DM7 = ["Dm7", "Dm7", "Fmaj7", "G"];
  test.each([
    ["Use Dm7 for two bars, then Fmaj7, then G", DM7],
    ["use D minor seven for two bars then F major seven then G", DM7],
    ["D minor 7 for 2 bars, F major 7, G", DM7],
    ["play B flat major, E flat and F sharp minor", ["Bb", "Eb", "F#m"]],
    ["Use the chords A, D, E", ["A", "D", "E"]],
  ])("%s", (text, chords) => expect(patchOf(text)).toEqual({ chords }));
});

test("Given a small word that is also a note name, when it is parsed, then it is not a chord", () => {
  expect(patchOf("A tambourine, add a tambourine")).toEqual({
    instruments: { percussion: { tambourine: true } },
    activeLayers: { percussion: true },
  });
});

test("Given one breath with many wishes, when it is parsed, then no wish is lost", () => {
  expect(patchOf("Give it a funk feel, add strings, then drop the bass and the tambourine")).toEqual({
    style: "funk",
    instruments: { harmony: "strings", percussion: { tambourine: false } },
    activeLayers: { harmony: true, bass: false },
  });
});

describe("Given a prompt, when it is parsed, then it knows where the change may land", () => {
  test.each([
    ["Bring in a tambourine", "beat"],
    ["Drop the tambourine on the next bar", "bar"],
    ["Bring in the drums on the next beat", "beat"],
    ["Use Dm7 on the next beat", "bar"],
  ])("%s: %s", (text, grid) => expect(parse(text)?.grid).toBe(grid));
});

test("Given a sound by name, when it is dropped, then the layer that plays it stops", () => {
  const song = { ...DISCO_SONG, instruments: { ...DISCO_SONG.instruments, lead: "organ" as const } };
  expect(parseText("drop the organ", song)?.patch).toEqual({ activeLayers: { lead: false } });
});

test("Given 'start over', when it is parsed, then the song is the bare beat", () => {
  expect(patchOf("Start over")).toEqual(BARE_SONG);
});

test.each(["What time is it", "", "I'd like a beer"])("Given no known word in '%s', then there is no command", (text) => {
  expect(parse(text)).toBeUndefined();
});
