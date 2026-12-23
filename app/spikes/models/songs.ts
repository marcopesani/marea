import { catalogue } from "@/lib/catalogue";
import { songRules } from "@/lib/core/rules";

export const rules = songRules(catalogue);

const master = { id: "master", kind: "master" };
const room = { id: "room", kind: "bus", chain: [{ id: "reverb", type: "reverb", seconds: 3, mix: 1 }] };
const base = { format: 1, beatsPerBar: 4, swing: 0, moods: {}, direction: "" };

/** Every other eighth note, a little softer. */
const eighths = Array.from({ length: 8 }, (_, i) => [i / 2, 0.1, 80, i % 2 ? 0.35 : 0.6]);

const small = rules.check({
  ...base,
  tempo: 96,
  key: "A minor",
  harmony: "Am | F | C | G",
  direction: "A quiet beginning on the shore. Nothing has happened yet.",
  channels: [
    {
      id: "drums",
      name: "Mouth drums",
      from: "voice",
      length: 4,
      sounds: [
        { name: "kick", source: { type: "membrane", volume: -6 }, notes: [[0, 0.3, 33, 0.9], [1.75, 0.3, 33, 0.6], [2.5, 0.3, 33, 0.8]] },
        { name: "snare", source: { type: "noise", volume: -14 }, notes: [[1, 0.2, 38, 0.8], [3, 0.2, 38, 0.85]] },
        { name: "hat", source: { type: "metal", volume: -28 }, notes: eighths },
      ],
      sends: { room: 0.08 },
    },
    {
      id: "bass",
      name: "Bass",
      length: 16,
      sounds: [
        {
          name: "bass",
          source: { type: "synth", wave: "triangle", volume: -11 },
          notes: [
            [0, 1.5, 33, 0.9], [2.5, 0.5, 33, 0.7], [3, 1, 36, 0.8],
            [4, 1.5, 29, 0.9], [6.5, 0.5, 29, 0.7], [7, 1, 33, 0.8],
            [8, 1.5, 36, 0.9], [10.5, 0.5, 36, 0.7], [11, 1, 40, 0.8],
            [12, 1.5, 31, 0.9], [14.5, 0.5, 31, 0.7], [15, 1, 35, 0.8],
          ],
        },
      ],
    },
    {
      id: "keys",
      name: "Keys",
      length: 16,
      sounds: [
        {
          name: "keys",
          source: { type: "fm", harmonicity: 1, brightness: 3, decay: 1.2, sustain: 0.2, release: 1, volume: -20 },
          notes: [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]].flatMap((chord, i) =>
            chord.map((pitch) => [i * 4 + 0.5, 3, pitch, 0.6]),
          ),
        },
      ],
      sends: { room: 0.25 },
    },
    room,
    master,
  ],
  scene: [
    { id: "sky", type: "sky" },
    { id: "sun", type: "disc", size: { base: 0.3, signal: "hits", amount: 0.04, from: "drums", sound: "kick" }, stripes: 5 },
    { id: "hills", type: "ridge" },
  ],
});

const empty = rules.check({
  ...base,
  tempo: 100,
  key: "",
  channels: [room, master],
  scene: [{ id: "sky", type: "sky", top: "#101014", bottom: "#26262e" }],
});

/** Editing starts from the small song. Writing from nothing starts from the empty one. */
export const startSongs = { small, empty };
