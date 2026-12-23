import type { Note, Song, Track } from "@/lib/core/song";
import { isDrum, toChord, wrongNotes } from "./check";
import { chordAt, type Harmony, harmonyOf, mod12, voicings } from "./chords";
import { lineOf, type Place } from "./notation";
import { withoutRubs } from "./rubs";

type Loose = Record<string, unknown>;
type Operation = { op?: string; at?: string; value?: unknown; to?: unknown };
type Apply = (song: Song, operations: unknown[]) => { song: Song; refused: { operation: unknown; reason: string }[] };

const MAX_LOOP = 128;
const BASS = /bass|sub|808/i;
const isObject = (value: unknown): value is Loose => typeof value === "object" && value !== null && !Array.isArray(value);
const partsOf = (at: unknown) => String(at ?? "").split("/").filter((part) => part && part !== "channels");

/**
 * Turns an answer with chords and lines into a song with plain notes. Everything that follows the chords
 * is right by construction. What the answer left behind (old chords, short loops, wrong long notes) is put in order.
 */
export function compile(song: Song, operations: unknown[], apply: Apply) {
  const problems: string[] = [];
  const list = (operations.filter(isObject) as Operation[]).map((one) => (one.at ? { ...one, at: named(song, one.at) } : one));
  const lastOf = (name: string) => list.findLast(({ at }) => at === name);
  const written = lastOf("harmony");
  const meter = Number(lastOf("beatsPerBar")?.to) || song.beatsPerBar;
  const symbols = String(written?.to ?? written?.value ?? song.harmony);
  const harmony = harmonyOf(symbols, meter);
  problems.push(...harmony.unknown.map((symbol) => `"${symbol}" is not a chord`));
  const hasBass = song.channels.some(({ id }) => BASS.test(id)) || list.some(({ value }) => isObject(value) && BASS.test(`${value.id} ${value.name}`));
  /** The longest line of each track. All the sounds of a track share one loop, also when they come one by one. */
  const longest = new Map<string, number>();

  const plainOf = (operation: Operation): Operation[] => {
    const key = operation.op === "add" ? "value" : "to";
    // Small models mix up the two names.
    const value = structuredClone(operation[key] ?? operation.to ?? operation.value);
    const parts = partsOf(operation.at);
    const id = parts[0] ?? (isObject(value) ? String(value.id) : "");
    const old = song.channels.find((one): one is Track => one.kind === "track" && one.id === id);
    const added = list.find(({ value }) => isObject(value) && value.id === id)?.value as Loose | undefined;
    const lengthNow = Number(list.findLast(({ at }) => at === `${id}/length`)?.to) || Number(added?.length) || old?.length || harmony.length || 16;
    const own = isObject(value) && Number(value.length) ? Number(value.length) : lengthNow;
    const isBass = BASS.test(`${id} ${old?.name ?? added?.name}`);
    const place: Place = { harmony, beatsPerBar: meter, hasBass, isBass, length: Math.max(own, longest.get(id) ?? 0) };

    const sounds = soundsIn(value, parts, old);
    const lines = sounds.map(({ text, drum }) => lineOf(text, place, drum));
    if (!lines.length) return [{ ...operation, at: withoutChannels(operation.at), [key]: value }];
    const length = Math.max(...lines.map((line) => line.length));
    longest.set(id, length);
    sounds.forEach(({ text, drum, set }) => {
      const line = lineOf(text, { ...place, length }, drum);
      problems.push(...line.problems.map((problem) => `${id}: ${problem}`));
      set(line.notes);
    });
    const at = withoutChannels(operation.at);
    if (isObject(value) && "sounds" in value) return [{ ...operation, at, [key]: { ...value, length } }];
    const done = typeof value === "string" ? sounds[0].notes() : value;
    const resized = length !== lengthNow ? [{ op: "change", at: `${id}/length`, to: length }] : [];
    return [{ ...operation, at, [key]: done }, ...resized];
  };
  // The first time finds the length of each loop, the second time fills it.
  list.forEach(plainOf);
  problems.length = harmony.unknown.length;
  const plain = list.flatMap(plainOf);

  const applied = apply(song, plain);
  const tidy = tidied(song, applied.song, harmony);
  return { song: tidy, problems, refused: applied.refused };
}

/** "scene/0/top" becomes "scene/sky/top": models count, but the parts of a song have names. */
function named(song: Song, at: string) {
  let here: unknown = song;
  return at.replace(/^channels\//, "").split("/").map((part) => {
    const list = here === song && part !== "scene" && part in song === false ? song.channels : here;
    if (!Array.isArray(list)) {
      here = isObject(here) ? here[part] : undefined;
      return part;
    }
    here = list.find((one) => (one.id ?? one.name) === part) ?? list[Number(part)] ?? list.find(({ type }) => type === part);
    return isObject(here) ? String(here.id ?? here.name) : part;
  }).join("/");
}

const withoutChannels = (at: unknown) => (at === "channels" ? at : String(at ?? "").replace(/^channels\//, ""));

/** All the notes that are written as text inside a value, with a way to replace them. */
function soundsIn(value: unknown, parts: string[], old?: Track) {
  const found: { text: string; drum: boolean; set: (notes: Note[]) => void; notes: () => Note[] }[] = [];
  const put = (holder: Loose, key: string, drum: boolean) => {
    if (typeof holder[key] !== "string") return;
    found.push({ text: String(holder[key]), drum, set: (notes) => (holder[key] = notes), notes: () => holder[key] as Note[] });
  };
  const visit = (sound: unknown) => {
    if (!isObject(sound)) return;
    const before = old?.sounds.find(({ name }) => name === (sound.name ?? parts[2]));
    const source = (sound.source ?? before?.source) as Track["sounds"][number]["source"] | undefined;
    put(sound, "notes", !!source && isDrum({ source }));
  };
  if (typeof value === "string" && parts.at(-1) === "notes") {
    const before = old?.sounds.find(({ name }) => name === parts[2]);
    put({ notes: value }, "notes", !!before && isDrum(before));
  } else if (Array.isArray(value)) value.forEach(visit);
  else if (isObject(value) && Array.isArray(value.sounds)) value.sounds.forEach(visit);
  else visit(value);
  return found;
}

/** Tracks that the answer did not write again: they follow the new chords and fill their new length. */
function tidied(before: Song, after: Song, harmony: Harmony): Song {
  const oldHarmony = harmonyOf(before.harmony, before.beatsPerBar);
  const isNew = harmony.chords.length > 0 && (before.harmony !== after.harmony || before.beatsPerBar !== after.beatsPerBar);
  /** What the person sang, and the parts that nobody asked to change. */
  const fixed = new Set<string>();
  const channels = after.channels.map((track) => {
    if (track.kind !== "track") return track;
    const old = before.channels.find((one): one is Track => one.kind === "track" && one.id === track.id);
    const same = (name: string, notes: Note[]) =>
      old && JSON.stringify(old.sounds.find((one) => one.name === name)?.notes) === JSON.stringify(notes);
    const follows = isNew && track.from !== "voice" && oldHarmony.chords.length > 0;
    const pitchedLeft = track.sounds.some((sound) => !isDrum(sound) && same(sound.name, sound.notes));
    const length = follows && pitchedLeft ? common(track.length, harmony.length) : track.length;
    const sounds = track.sounds.map((sound) => {
      const kept = same(sound.name, sound.notes);
      if (kept && !follows) fixed.add(`${track.id}/${sound.name}`);
      const loop = kept && old ? Math.min(old.length, track.length) : track.length;
      const notes = loop < length ? filled(sound.notes, loop, length) : sound.notes;
      return { ...sound, notes: follows && kept && !isDrum(sound) ? moved(notes, oldHarmony, harmony) : notes };
    });
    const audible = sounds.filter(({ notes }) => notes.length);
    return { ...track, length, sounds: audible.length ? audible : sounds };
  });
  return withoutRubs(corrected({ ...after, channels }, harmony, fixed), harmony, fixed);
}

function common(length: number, other: number) {
  let result = length;
  while (result % other && result < MAX_LOOP) result += length;
  return result % other ? length : result;
}

const filled = (notes: Note[], loop: number, length: number) =>
  Array.from({ length: Math.ceil(length / loop) }, (_, turn) =>
    notes.filter(([start]) => start < loop).map(([start, ...rest]): Note => [start + turn * loop, ...rest]),
  )
    .flat()
    .filter(([start]) => start < length);

/** The same part over other chords: chords get new voicings, single notes keep their role in the chord. */
function moved(notes: Note[], from: Harmony, to: Harmony): Note[] {
  const groups = Map.groupBy(notes, ([start]) => start);
  const voices = Math.max(...[...groups.values()].map((group) => group.length));
  if (voices >= 3) {
    const pitches = notes.map(([, , pitch]) => pitch);
    const around = pitches.reduce((sum, pitch) => sum + pitch, 0) / pitches.length;
    const chords = voicings(to, voices, around, true);
    return [...groups].flatMap(([start, group]) =>
      chords[to.chords.indexOf(chordAt(to, start))].map((pitch): Note => [start, group[0][1], pitch, group[0][3]]),
    );
  }
  return notes.map(([start, length, pitch, loudness]) => {
    const old = chordAt(from, start).chord;
    const { chord } = chordAt(to, start);
    const role = old.tones.indexOf(mod12(pitch));
    const wanted = role === 0 ? chord.bass : chord.tones[role];
    if (wanted === undefined) return [start, length, toChord(chord, pitch), loudness];
    return [start, length, pitch + ((mod12(wanted - pitch) + 6) % 12) - 6, loudness];
  });
}

/** Long notes that fight with their chord move to the nearest note of the chord. `fixed` sounds stay. */
function corrected(song: Song, harmony: Harmony, fixed: Set<string>): Song {
  const wrong = wrongNotes(song, harmony).filter(({ track, sound }) => !fixed.has(`${track.id}/${sound.name}`));
  if (!wrong.length) return song;
  const channels = song.channels.map((track) => {
    if (track.kind !== "track") return track;
    const sounds = track.sounds.map((sound) => ({
      ...sound,
      notes: sound.notes.map((note, index): Note => {
        const found = wrong.find((one) => one.sound === sound && one.index === index);
        return found ? [note[0], note[1], toChord(found.chord, note[2]), note[3]] : note;
      }).filter(([start, , pitch], index, all) => index === all.findIndex((one) => one[0] === start && one[2] === pitch)),
    }));
    return { ...track, sounds };
  });
  return { ...song, channels };
}
