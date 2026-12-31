import type { SungNote } from "@/lib/disco/commands";

export const EXAMPLES = [
  "Add chords",
  "Give it a disco feel",
  "Use Dm7 for two bars, then Fmaj7, then G",
  "Make the chords sound more like an organ",
  "Bring in a tambourine",
  "Drop the tambourine on the next bar",
  "Make the bass a synth bass",
  "Classic house piano sound",
  "Give it a funk feel",
  "Drop the bass and the drums",
  "Bring everything back",
  "A bit faster",
];

/** Pitches with the free timing of a voice, as a pitch detector would give them. */
export const PHRASES: { name: string; notes: SungNote[] }[] = [
  {
    name: "Rising phrase",
    notes: [
      { pitch: 74, startMs: 12, durationMs: 340 },
      { pitch: 77, startMs: 391, durationMs: 330 },
      { pitch: 81, startMs: 744, durationMs: 610 },
      { pitch: 79, startMs: 1522, durationMs: 220 },
      { pitch: 77, startMs: 1760, durationMs: 240 },
      { pitch: 74, startMs: 2010, durationMs: 890 },
      { pitch: 72, startMs: 3265, durationMs: 210 },
      { pitch: 74, startMs: 3520, durationMs: 400 },
    ],
  },
  {
    name: "Short answer",
    notes: [
      { pitch: 81, startMs: 0, durationMs: 180 },
      { pitch: 81, startMs: 381, durationMs: 170 },
      { pitch: 79, startMs: 760, durationMs: 230 },
      { pitch: 77, startMs: 1010, durationMs: 420 },
      { pitch: 74, startMs: 1498, durationMs: 450 },
    ],
  },
];

type Step = { atMs: number; text: string; notes?: SungNote[] };

/** The prompts of check 1, after a reset. */
export const BURST: Step[] = [
  { atMs: 0, text: "Start over" },
  { atMs: 3000, text: "Add chords" },
  { atMs: 3900, text: "Give it a disco feel" },
  { atMs: 5440, text: "Use Dm7 for two bars, then Fmaj7, then G" },
];

/** A whole track from nothing, in the order of the Google demo. */
export const DEMO: Step[] = [
  ...BURST,
  { atMs: 11200, text: "Make the chords sound more like an organ" },
  { atMs: 15300, text: "Bring in a bassline" },
  { atMs: 21700, text: "Classic house piano sound" },
  { atMs: 27600, text: "Bring in a tambourine" },
  { atMs: 32400, text: `Sung: ${PHRASES[0].name}`, notes: PHRASES[0].notes },
];
