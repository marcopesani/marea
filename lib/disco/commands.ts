import { findChords } from "./chords";
import { BARE_SONG, type Instrument, type Layer, type MelodyNote, type Patch, type Song, STEPS_PER_BEAT } from "./song";

/** One note as a singer makes it: a pitch and free timing. */
export type SungNote = { pitch: number; startMs: number; durationMs: number };
export type Grid = "beat" | "bar";
export type Command = { patch: Patch; grid: Grid };

const TEMPO = { min: 60, max: 180, change: 8 };

const OFF =
  /\b(drop(?! in)|remove|mute|kill|cut|lose|without|no|stop|silence|get rid of|turn off)\b|\btake\b.*\b(out|away|off)\b/;
const ON = /\b(add|bring|give|put|start|want|need|unmute|turn on|play|have|with|drop in|back)\b/;

type Rule = [RegExp, (on: boolean) => Patch];
const drums = (on: boolean) => ({ kick: on, clap: on, hats: on });
const piece = (name: string) => (on: boolean): Patch => ({
  instruments: { percussion: { [name]: on } },
  ...(on && { activeLayers: { percussion: true } }),
});
const layer = (name: Layer) => (on: boolean): Patch => ({ activeLayers: { [name]: on } });

const PARTS: Rule[] = [
  [/\btamb(ou?rines?|o)\b/, piece("tambourine")],
  [/\b(kick|bass drum)s?\b/, piece("kick")],
  [/\b(clap|snare)s?\b/, piece("clap")],
  [/\bhats?\b/, piece("hats")],
  [/\b(drums?|beats?)\b/, (on) => ({ instruments: { percussion: drums(on) }, ...(on && layer("percussion")(on)) })],
  [
    /\bpercussion\b/,
    (on) => ({
      instruments: { percussion: { ...drums(on), ...(!on && { tambourine: false }) } },
      activeLayers: { percussion: on },
    }),
  ],
  [/\bbass ?(line)?\b(?! drum)/, layer("bass")],
  [/\b(chords?|harmony|keys|keyboards?)\b/, layer("harmony")],
  [/\b(lead|melody|solo|tune)\b/, layer("lead")],
  [
    /\b(everything|all)\b/,
    (on) => ({ activeLayers: { harmony: on, bass: on, percussion: on, lead: on } }),
  ],
];

const LAYER_NAMES: [RegExp, Exclude<Layer, "percussion">][] = [
  [/\bbass ?(line)?\b/, "bass"],
  [/\b(lead|melody|solo|tune)\b/, "lead"],
  [/\b(chords?|harmony|keys|keyboards?)\b/, "harmony"],
];
const INSTRUMENTS: [RegExp, Instrument, Exclude<Layer, "percussion">][] = [
  [/\b(slap|slapped|slapping)\b/, "slap bass", "bass"],
  [/\bsynth(esi[sz]er)? bass\b|\bbass\b.*\bsynth/, "synth bass", "bass"],
  [/\bbass guitar\b|\bfinger(ed)? bass\b|\bbass.*\b(live|finger)/, "finger bass", "bass"],
  [/\b(electric piano|rhodes|wurli(tzer)?)\b/, "electric piano", "harmony"],
  [/\bpiano\b/, "piano", "harmony"],
  [/\b(organ|hammond)\b/, "organ", "harmony"],
  [/\b(strings?|violins?)\b/, "strings", "harmony"],
  [/\b(flute)\b/, "flute", "lead"],
  [/\b(brass|horns?|trumpets?)\b/, "brass", "lead"],
  [/\bsynth(esi[sz]er)?\b/, "synth", "lead"],
];

const STYLES: [RegExp, Song["style"]][] = [
  [/\bdisco/, "disco"],
  [/\bhouse?y?\b(?! piano)/, "house"],
  [/\bfunk/, "funk"],
  [/\b(plain|simple|basic)\b/, "plain"],
];

/** Joins two patches. The second one wins. */
function join(first: Patch, second: Patch): Patch {
  const joined: Record<string, unknown> = { ...first };
  for (const [key, value] of Object.entries(second)) {
    const old = joined[key];
    const nested = [old, value].every((one) => typeof one === "object" && !Array.isArray(one));
    joined[key] = nested ? join(old as Patch, value as Patch) : value;
  }
  return joined;
}

function instrumentPatch(clause: string, off: boolean, on: boolean, song: Song): Patch | undefined {
  const match = INSTRUMENTS.find(([words]) => words.test(clause));
  if (!match) return;
  const [, instrument, usual] = match;
  const named = LAYER_NAMES.find(([words]) => words.test(clause))?.[1];
  if (off) {
    const playing = (["harmony", "bass", "lead"] as const).find((one) => song.instruments[one] === instrument);
    return layer(named ?? playing ?? usual)(false);
  }
  const target = named ?? usual;
  return { instruments: { [target]: instrument }, ...(on && layer(target)(true)) };
}

function tempoPatch(text: string, { bpm }: Song): Patch {
  const [number] = text.match(/\b\d{2,3}(?=\s*(bpm|beats))|(?<=\b(tempo|speed|bpm)\D*)\d{2,3}\b/) ?? [];
  const wanted = number
    ? Number(number)
    : /\bfaster|speed (it )?up\b/.test(text)
      ? bpm + TEMPO.change
      : /\bslower|slow (it )?down\b/.test(text)
        ? bpm - TEMPO.change
        : undefined;
  return wanted ? { bpm: Math.min(TEMPO.max, Math.max(TEMPO.min, wanted)) } : {};
}

/** Changes of these values in the middle of a bar would break the bar. */
const needsBar = (patch: Patch) => ["bpm", "style", "chords", "leadMelody"].some((key) => key in patch);

/**
 * Turns words into a patch. `song` is the song after all commands that are already waiting,
 * so "faster" said twice counts twice. Returns nothing when no word is known.
 */
export function parseText(text: string, song: Song): Command | undefined {
  if (/\b(start over|start again|reset|from scratch)\b/i.test(text)) return { patch: BARE_SONG, grid: "bar" };

  const { chords, rest } = findChords(text);
  const words = rest.toLowerCase().replaceAll(/\bhi[- ]hats?\b/g, "hats");
  const onBar = /\b(next|the) (bar|measure|downbeat)\b/.test(words);
  const music = words.replaceAll(/\b(on|at|from|in|with)? ?the (next )?(bar|measure|downbeat|beat)\b(?=\W|$)/g, (phrase) =>
    /next|bar|measure|downbeat/.test(phrase) ? " " : phrase,
  );

  let patch: Patch = { ...(chords.length > 0 && { chords }), ...tempoPatch(music, song) };
  const style = STYLES.find(([name]) => name.test(music));
  if (style) patch.style = style[1];

  // "Drop the bass and the tambourine": the second part has no verb and uses the first one.
  let off = false;
  let on = false;
  for (const clause of music.split(/[.,;!?]|\bthen\b|\band\b|\bbut\b/)) {
    const saysOff = OFF.test(clause);
    const saysOn = ON.test(clause) && !saysOff;
    if (saysOff || saysOn) [off, on] = [saysOff, saysOn];
    const change =
      instrumentPatch(clause, off, on, song) ??
      (off || on
        ? PARTS.filter(([name]) => name.test(clause)).reduce((all, [, make]) => join(all, make(on)), {} as Patch)
        : {});
    patch = join(patch, change);
  }

  if (Object.keys(patch).length === 0) return;
  return { patch, grid: onBar || needsBar(patch) ? "bar" : "beat" };
}

/** Moves sung notes to the nearest sixteenth. The first note becomes the start of the melody. */
export function parseMelody(notes: SungNote[], { bpm }: Song): Command {
  const toBeats = (ms: number) => Math.round((ms / 60000) * bpm * STEPS_PER_BEAT) / STEPS_PER_BEAT;
  const first = Math.min(...notes.map(({ startMs }) => startMs));
  const leadMelody = notes.map(({ pitch, startMs, durationMs }): MelodyNote => ({
    pitch: Math.round(pitch),
    start: toBeats(startMs - first),
    length: Math.max(1 / STEPS_PER_BEAT, toBeats(durationMs)),
  }));
  return { patch: { leadMelody, activeLayers: { lead: true } }, grid: "bar" };
}
