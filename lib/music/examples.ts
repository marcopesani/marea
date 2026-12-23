/** Finished answers to requests that are not in the evals. They show the level of detail that the lessons ask for. */
export const examples = [
  {
    about: "A place. The song before was a small beat with bass and keys in A minor. Look at the eight bars, the new cadence, and the horn that speaks when the celesta is silent.",
    request: "Take us to a village in the snow",
    answer: {
      heard: "Take us to a village in the snow",
      direction: "Night, snow, one lit window. The beat walks slowly in boots, and a celesta tells a short story that a far horn answers.",
      plan: {
        wish: "cold outside, warm inside; big change",
        keep: "A minor, the first three chords, the bass role",
        harmony: "8 bars; the second half goes to Dm9 and a real E7b9 that pulls home",
        groove: "half time, brushes; the bass leaves beat 3 free for the snare",
        motif: "pickup, leap to the ninth, fall; bar 5 goes higher, bar 7 climbs, bar 8 sighs",
        surprise: "sleigh bells in groups of three against four",
        remove: "the bright hat",
      },
      operations: [
        { op: "change", at: "tempo", to: 76 },
        { op: "change", at: "harmony", to: "Am9 | Fmaj7 | Cmaj7 | G6 | Am9 | Dm9 | Fmaj7 E7sus4 | E7b9" },
        {
          op: "change", at: "drums/sounds", to: [
            { name: "kick", source: { type: "membrane", octaves: 4, decay: 0.4, volume: -8 }, notes: "X.....x.........|X.....x.......o.|X.....x.........|X.....x...x.....|X.....x.........|X.....x.......o.|X.....x...x.....|X..........o..x." },
            { name: "snare", source: { type: "noise", color: "pink", tone: 1800, decay: 0.22, volume: -17 }, notes: "........x.......|........x.....o.|........x.......|........x..o....|........x.......|........x.....o.|........x.......|........x..o.o.x" },
          ],
        },
        { op: "change", at: "bass/sounds/bass/notes", to: "1:2.5 5:.5 1:.5 >:.5 | 1:2.5 5:.5 3:1 | 1:1.5 -:1 5:.5 3:.5 >:.5 | 1:2 -:.5 5:.5 8:.5 >:.5 | 1:2.5 5:.5 1:.5 >:.5 | 1:2.5 5:.5 3:1 | 1:1.5 5:.5 1:2 | 1:1 -:.5 1:.5 3:1 5:1" },
        { op: "change", at: "keys/sounds/keys/source", to: { type: "fm", harmonicity: 1, brightness: 2, attack: 0.01, decay: 1.8, sustain: 0.2, release: 1.6, volume: -20 } },
        { op: "change", at: "keys/sounds/keys/notes", to: "around=C4 roll=.03 x:2.5 v3+v4:.5? v2:1? | -:.5 x:2 v3:.5? v4:1? | x:3 v2+v3:1? | -:.5 x:1.5 v4:.5? v3:.5? v2:1? | x:2.5 v3+v4:.5? v2:1? | -:.5 x:2 v3:.5? v4:1? | x:2 x:2 | x:3! -:1" },
        { op: "add", at: "keys/chain", value: { id: "warm", type: "chorus", speed: 0.3, depth: 0.5, mix: 0.3 } },
        {
          op: "add", at: "channels", value: {
            id: "celesta", name: "Celesta in the window", kind: "track", length: 32, level: 1,
            sounds: [{ name: "celesta", source: { type: "fm", harmonicity: 4, brightness: 4, attack: 0.002, decay: 1.4, sustain: 0, release: 2, volume: -14 }, notes: "-:.5 E5:.5 B5:1.5! A5:.5 G5:1 | E5:2.5 -:1.5 | -:.5 E5:.5 G5:1.5 D5:.5 E5:1 | D5:2 B4:.5 -:1.5 | -:.5 E5:.5 B5:1.5! C6:.5 B5:1 | A5:1 F5:.5 E5:2 -:.5 | -:.5 C5:.5 F5:.5 A5:.5 A5:1.5! -:.5 | G#5:1.5 F5:.5? E5:2" }],
            chain: [{ id: "echo", type: "echo", time: 0.75, feedback: 0.3, mix: 0.22 }], sends: { room: 0.35 },
          },
        },
        {
          op: "add", at: "channels", value: {
            id: "horn", name: "Far horn", kind: "track", length: 32, level: 1,
            sounds: [{ name: "horn", source: { type: "synth", wave: "sawtooth", attack: 0.12, decay: 0.3, sustain: 0.6, release: 0.9, volume: -22 }, notes: "-:4 | -:2.5 C4:.5 A3:1 | -:4 | -:2.5 D4:.5 B3:1 | -:4 | -:3.5 A3:.5 | C4:1.5 -:.5 B3:2 | -:4" }],
            chain: [{ id: "soft", type: "filter", kind: "lowpass", frequency: 1100 }], sends: { room: 0.6 },
          },
        },
        {
          op: "add", at: "channels", value: {
            id: "sleigh", name: "Sleigh bells", kind: "track", length: 3, level: 1,
            sounds: [{ name: "sleigh", source: { type: "metal", decay: 0.12, tone: 7000, volume: -31 }, notes: "@0 x:.25 @1.5 x:.25? @2.25 x:.25?" }],
            chain: [{ id: "pan", type: "pan", position: { base: -0.5, signal: "wave", amount: 1, beats: 32 } }], sends: { room: 0.3 },
          },
        },
        { op: "change", at: "room/chain/reverb/seconds", to: 4.5 },
        { op: "change", at: "sky/top", to: "#0b1730" },
        { op: "change", at: "sky/bottom", to: "#5b7ea6" },
        { op: "add", at: "scene", value: { id: "snow", type: "particles" } },
      ],
      say: "Snow is falling: listen for the celesta in the window and the horn far away.",
    },
  },
  {
    about: "One new part. Everything else stays. The chords are a loop of 4 bars, but the melody is 8 bars long, no two bars have the same rhythm, and the highest note comes once.",
    request: "Add a violin",
    answer: {
      heard: "Add a violin",
      direction: "The violin enters like a person who has waited for the right moment: a short question, a longer answer, then one high note that it does not repeat.",
      plan: {
        wish: "one expressive voice; small to medium change",
        keep: "drums, bass, chords and tempo exactly as they are",
        harmony: "same",
        groove: "same; the violin starts after the beat",
        motif: "a rising sixth and a sigh; bars 5 and 6 bring it back higher, bar 7 sings, bar 8 rests",
        surprise: "the last bar stops early, so the loop breathes",
        remove: "the keys go a little lower to leave space",
      },
      operations: [
        {
          op: "add", at: "channels", value: {
            id: "violin", name: "Violin", kind: "track", length: 32, level: 1,
            sounds: [{ name: "violin", source: { type: "synth", wave: "sawtooth", attack: 0.09, decay: 0.3, sustain: 0.75, release: 0.5, volume: -15 }, notes: "-:.5 G4:.5 E5:2 D5:.5 C5:.5 | A4:2.5 -:.5 C5:.5 D5:.5 | E5:1.5 G5:.5 E5:1 D5:.5 C5:.5 | D5:3 -:1 | -:.5 C5:.5 A5:2! G5:.5 E5:.5 | F5:1 E5:.5 C5:1.5 -:.5 D5:.5 | E5:.5 F5:.5 G5:2 E5:1 | D5:1.5 B4:.5? -:2" }],
            chain: [
              { id: "wood", type: "filter", kind: "lowpass", frequency: 2600 },
              { id: "vibrato", type: "chorus", speed: 5, depth: 0.2, mix: 0.3 },
            ],
            sends: { room: 0.4 },
          },
        },
        { op: "change", at: "keys/level", to: 0.8 },
      ],
      say: "A violin joins you, first shy, then with one high note.",
    },
  },
  {
    about: "A style. The beat, the bass and the chords are all written again in the language of the style, and every loop has a change at its end.",
    request: "Drum and bass please",
    answer: {
      heard: "Drum and bass please",
      direction: "Fast drums over slow, wide chords: the body runs, the head floats. The old chords stay, seen from a train.",
      plan: {
        wish: "fast, dark, moving; big change",
        keep: "the chords of the first half",
        harmony: "8 bars, Dm9 and E7#9 in the second half",
        groove: "broken beat with ghost snares; the sub holds long notes and jumps where the kick is silent",
        motif: "three notes with an echo, answered an octave lower",
        surprise: "the drums stop for the last beat of bar 8",
        remove: "the short keys become a pad",
      },
      operations: [
        { op: "change", at: "tempo", to: 172 },
        { op: "change", at: "harmony", to: "Am9 | Am9 | Fmaj9 | Fmaj9 | Dm9 | Dm9 | Fmaj7 | E7#9" },
        {
          op: "change", at: "drums/sounds", to: [
            { name: "kick", source: { type: "membrane", octaves: 5, decay: 0.25, volume: -6 }, notes: "X.........X.....|X.........X..x..|X.........X.....|X..x......X.....|X.........X.....|X.........X..x..|X.........X.....|X..x......x....." },
            { name: "snare", source: { type: "noise", color: "white", tone: 2400, decay: 0.15, volume: -11 }, notes: "....X..o.o..X...|....X..o.o..X..o|....X..o.o..X...|....X..o.o..X.oo|....X..o.o..X...|....X..o.o..X..o|....X..o.o..X...|....X..o.oxxX..." },
            { name: "hat", source: { type: "metal", decay: 0.05, tone: 7000, volume: -27 }, notes: "x.o.x.o.x.o.x.o.|x.o.x.o.x.o.x.ox|x.o.x.o.x.o.x.o.|x.o.x.o.x.o.x.o.|x.o.x.o.x.o.x.o.|x.o.x.o.x.o.x.ox|x.o.x.o.x.o.x.o.|x.o.x.o.x.o....." },
          ],
        },
        { op: "change", at: "bass/sounds/bass/source", to: { type: "mono", wave: "sawtooth", cutoff: 180, octaves: 2, resonance: 3, attack: 0.01, sustain: 0.8, release: 0.2, volume: -10 } },
        { op: "change", at: "bass/sounds/bass/notes", to: "1:2.5! -:.5 8:.5 5:.5 | 1:1.5 -:1 b7:.5 5:1 | 1:2.5! -:.5 8:.5 5:.5 | 1:1.5 -:1.5 3:.5 >:.5 | 1:2.5! -:.5 8:.5 5:.5 | 1:1.5 -:1 b7:.5 5:1 | 1:3 5:1 | 1:2! -:.5 3:.5 -:1" },
        { op: "change", at: "keys/sounds/keys", to: { source: { type: "synth", wave: "fatsawtooth", attack: 0.6, decay: 1, sustain: 0.7, release: 1.8, volume: -22 }, notes: "x:7.5 -:.5 | x:6 x:2? | x:7.5 -:.5 | x:4 | x:3 -:1" } },
        { op: "add", at: "keys/chain", value: { id: "open", type: "filter", kind: "lowpass", frequency: { base: 500, signal: "wave", amount: 2200, beats: 64 } } },
        {
          op: "add", at: "channels", value: {
            id: "signal", name: "Signal", kind: "track", length: 32, level: 1,
            sounds: [{ name: "signal", source: { type: "fm", harmonicity: 2, brightness: 5, decay: 0.5, sustain: 0.1, release: 0.8, volume: -17 }, notes: "-:1 E5:.5 G5:.5 B5:1.5! -:.5 | -:2.5 B4:.5 A4:1 | -:1 E5:.5 G5:.5 C6:1! A5:.5 -:.5 | -:4 | -:.5 F5:.5 A5:1 E5:1.5 -:.5 | -:2 D5:.5 F5:.5 E5:1 | -:1 C5:1.5 A4:.5 E5:1 | D5:.75 G#4:1.25 -:2" }],
            chain: [{ id: "echo", type: "echo", time: 0.75, feedback: 0.45, mix: 0.35 }], sends: { room: 0.4 },
          },
        },
        { op: "change", at: "hills/form", to: "peaks" },
        { op: "change", at: "sky/darkness", to: 0.6 },
      ],
      say: "Hold on: the drums run at 172 and the chords fly above them.",
    },
  },
  {
    about: "A form. Every level uses 16 values of 4 beats (16 bars): 7 bars of build, one bar almost empty, then 8 bars of the big part. So the big part starts on bar 9, on the first chord of the harmony. The new parts of the big part are silent until then.",
    request: "Begin with almost nothing and open up like a sunrise",
    answer: {
      heard: "Begin with almost nothing and open up like a sunrise",
      direction: "One thin line of light, then colour after colour. The sun comes over the hill in one bar, not slowly.",
      plan: {
        wish: "patience, then arrival; big change of form, not of notes",
        keep: "all the old parts and their notes",
        harmony: "same",
        groove: "first the keys alone, then bass, then drums through a filter; the big part adds claps and wide chords",
        motif: "a hook that nobody hears before the arrival",
        surprise: "one bar of silence just before the sun",
        remove: "nothing is muted for ever",
      },
      operations: [
        { op: "change", at: "drums/level", to: { base: 0, signal: "steps", amount: 1, beats: 4, values: [0, 0, 0.25, 0.35, 0.45, 0.6, 0.75, 0, 1, 1, 1, 1, 1, 1, 1, 1] } },
        { op: "add", at: "drums/chain", value: { id: "far", type: "filter", kind: "highpass", frequency: { base: 25, signal: "steps", amount: 3000, beats: 4, values: [1, 1, 0.8, 0.6, 0.4, 0.3, 0.5, 1, 0, 0, 0, 0, 0, 0, 0, 0] } } },
        { op: "change", at: "bass/level", to: { base: 0, signal: "steps", amount: 1, beats: 4, values: [0, 0, 0, 0, 0.6, 0.7, 0.8, 0, 1, 1, 1, 1, 1, 1, 1, 1] } },
        { op: "add", at: "keys/chain", value: { id: "light", type: "filter", kind: "lowpass", frequency: { base: 350, signal: "steps", amount: 6000, beats: 4, glide: "yes", values: [0, 0.03, 0.08, 0.15, 0.25, 0.4, 0.7, 0.2, 1, 1, 1, 1, 1, 1, 1, 1] } } },
        {
          op: "add", at: "channels", value: {
            id: "sun", name: "Sun chords", kind: "track", length: 16, level: { base: 0, signal: "steps", amount: 1, beats: 4, values: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1] },
            sounds: [
              { name: "wide", source: { type: "synth", wave: "fatsawtooth", attack: 0.02, decay: 0.4, sustain: 0.6, release: 0.4, volume: -18 }, notes: "voices=4 around=E4 x:1.5! x:1 x:1.5 | x:1.5! x:1 x:.5 x:1 | x:1.5! x:1 x:1.5 | x:1.5! x:.5 x:.5 x:.5 x:1!" },
              { name: "clap", source: { type: "noise", tone: 1500, decay: 0.2, volume: -12 }, notes: "....X.......X...|....X.......X..o" },
            ],
            chain: [{ id: "pump", type: "volume", db: { base: 0, signal: "hits", amount: -7, from: "drums", sound: "kick", fall: 0.4 } }], sends: { room: 0.25 },
          },
        },
        {
          op: "add", at: "channels", value: {
            id: "hook", name: "Morning hook", kind: "track", length: 16, level: { base: 0, signal: "steps", amount: 1, beats: 4, values: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1] },
            sounds: [{ name: "hook", source: { type: "synth", wave: "square", attack: 0.005, decay: 0.25, sustain: 0.35, release: 0.3, volume: -18 }, notes: "-:.5 E5:.5 A5:.75 G5:.75 E5:1 -:.5 | F5:.75 E5:.75 C5:1.5 -:1 | -:.5 E5:.5 G5:.75 C6:1.25! B5:.5 G5:.5 | D5:1.5 G5:.5 B4:1 -:1" }],
            chain: [{ id: "echo", type: "echo", time: 0.75, feedback: 0.3, mix: 0.2 }], sends: { room: 0.25 },
          },
        },
        {
          op: "add", at: "channels", value: {
            id: "wind", name: "Rising air", kind: "track", length: 64, level: { base: 0, signal: "steps", amount: 1, beats: 4, values: [0, 0, 0.05, 0.15, 0.3, 0.5, 0.8, 1, 0, 0, 0, 0, 0, 0, 0, 0] },
            sounds: [
              { name: "wind", source: { type: "noise", color: "pink", tone: 2500, attack: 2, sustain: 1, release: 0.3, volume: -18 }, notes: "x:31.5" },
              { name: "roll", source: { type: "noise", tone: 2600, decay: 0.12, volume: -15 }, notes: "................|................|................|................|x...x...x...x...|x...x...x...x...|x.x.x.x.x.x.x.x.|xxxxxxxxxxxxXXXX|................|................|................|................|................|................|................|................" },
            ],
            chain: [], sends: { room: 0.3 },
          },
        },
        { op: "add", at: "drums/sounds", value: { name: "crash", source: { type: "metal", decay: 3, volume: -22 }, notes: "X...............|................|................|................|................|................|................|................" } },
        { op: "change", at: "sun/size", to: { base: 0.08, signal: "steps", amount: 0.35, beats: 4, values: [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.1, 1, 1, 1, 1, 1, 1, 1, 1] } },
      ],
      say: "Listen to the thin light first: the sun comes over the hill after one empty bar.",
    },
  },
];
