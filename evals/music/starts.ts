import { rules, startSongs } from "@/app/spikes/models/songs";
import type { Song } from "@/lib/core/song";
import { compile } from "@/lib/music/compile";

const written = (operations: unknown[]): Song => {
  const { song, refused, problems } = compile(startSongs.empty, operations, rules.apply);
  if (refused.length || problems.length) throw new Error(JSON.stringify([refused, problems]));
  return song;
};
const to = (at: string, value: unknown) => ({ op: "change", at, to: value });
const track = (id: string, length: number, sounds: unknown[], more = {}) => ({
  op: "add", at: "channels", value: { id, name: id, length, sounds, sends: { room: 0.2 }, ...more },
});
const sound = (name: string, type: string, volume: number, notes: string, more = {}) => ({
  name, source: { type, volume, ...more }, notes,
});

/** The songs that play when the request arrives. */
export const starts: Record<string, Song> = {
  ...startSongs,
  // A melody from a voice, without chords. G major or E minor both work.
  hummed: written([
    to("tempo", 84), to("key", "G major"),
    track("voice", 32, [sound("voice", "synth", -14,
      "-:1 D4:1 G4:1 A4:1 | B4:2.5 A4:.5 G4:1 | E4:3 -:1 | -:1 E4:1 A4:1 B4:1 | C5:2.5 B4:.5 A4:1 | F#4:3 -:1 | -:1 G4:1 B4:1 D5:1 | A4:1 B4:1 G4:2",
      { wave: "triangle" })], { from: "voice", name: "My voice" }),
  ]),
  waltz: written([
    to("beatsPerBar", 3), to("tempo", 138), to("key", "D minor"), to("harmony", "Dm | Gm | A7 | Dm"),
    track("bass", 12, [sound("bass", "synth", -12, "1:1 -:2")]),
    track("organ", 12, [sound("organ", "synth", -20, "-:1 x:.6 -:.4 x:.6 -:.4", { wave: "square" })]),
    track("tune", 12, [sound("tune", "pluck", -13, "F5:2 E5:1 | D5:2 Bb4:1 | C#5:1 E5:1 G5:1 | F5:2 -:1")]),
  ]),
  house: written([
    to("tempo", 122), to("swing", 0.15), to("key", "C minor"), to("harmony", "Cm9 | Cm9 | Abmaj7 | G7#9"),
    track("drums", 16, [
      sound("kick", "membrane", -6, "X...X...X...X..."),
      sound("clap", "noise", -15, "....X.......X..o"),
      sound("hat", "metal", -26, "..x...x...x...xx"),
    ]),
    track("bass", 16, [sound("bass", "mono", -12, "-:.5 1:.5 -:.25 1:.25 8:.5 -:.5 5:.5 -:.5 >:.5")]),
    track("keys", 16, [sound("keys", "fm", -18, "-:.75 x:.25 -:1 x:.5 -:1.5", { harmonicity: 1, brightness: 3 })]),
  ]),
};
