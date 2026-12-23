import { z } from "zod";
import type { Catalogue, Entry, Param } from "./entry";
import { isNumber } from "./entry";
import { limits } from "./limits";
import type { Moved, Song } from "./song";

const operationSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("add"), at: z.string(), value: z.unknown() }),
  z.object({ op: z.literal("change"), at: z.string(), to: z.unknown() }),
  z.object({ op: z.literal("remove"), at: z.string() }),
]);
export type Operation = z.infer<typeof operationSchema>;
export type Refused = { operation: unknown; reason: string };

const clamped = (min: number, max: number) =>
  z.number().transform((value) => Math.min(max, Math.max(min, value)));

const text = (length: number) => z.string().transform((value) => value.slice(0, length));

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isMoved = (value: unknown): value is Moved => isObject(value) && "signal" in value;

/** The check and the operations for songs made with this catalogue. */
export function songRules(catalogue: Catalogue) {
  const signals = z.union(
    catalogue.signals.map((entry) => settingsOf(entry, "signal")) as unknown as [z.ZodType],
  );

  function movable(min: number, max: number) {
    const range = max - min;
    const moved = z
      .looseObject({ base: clamped(min, max), amount: clamped(-range, range) })
      .transform((value, context) => {
        const signal = signals.safeParse(value);
        if (signal.success) return { base: value.base, amount: value.amount, ...(signal.data as object) };
        context.addIssue("Unknown signal");
        return z.NEVER;
      });
    return z.union([clamped(min, max), moved]);
  }

  function valueOf(param: Param): z.ZodType {
    if (isNumber(param)) {
      const { min, max } = param;
      return (param.live ? movable(min, max) : clamped(min, max)).catch(param.default as never);
    }
    if ("options" in param) return z.enum(param.options).catch(param.default);
    if ("color" in param) return z.string().regex(/^#[0-9a-f]{6}$/i).catch(param.color);
    if ("list" in param) {
      const { min, max } = param.list;
      return z.array(clamped(min, max)).min(1).max(limits.steps).catch(param.default);
    }
    if ("ref" in param) return z.string();
    return z.string().max(80).catch(param.text);
  }

  /** `key` is where the name of the entry is written: "type" or "signal". */
  function settingsOf(entry: Entry, key: string) {
    const params = Object.entries(entry.params).map(([name, param]) => [name, valueOf(param)]);
    return z.object({ [key]: z.literal(entry.id), ...Object.fromEntries(params) });
  }

  const oneOf = (entries: readonly Entry[]) =>
    z.discriminatedUnion("type", entries.map((entry) => settingsOf(entry, "type")) as never);

  /** A list of parts with different ids. A missing id becomes the type. */
  function modules(entries: readonly Entry[], max: number) {
    const settings = oneOf(entries);
    return z
      .array(z.looseObject({ id: z.string().optional() }))
      .max(max)
      .transform((list, context) => {
        const ids = new Set<string>();
        return list.map((raw) => {
          const parsed = settings.safeParse(raw);
          if (!parsed.success) {
            context.addIssue(`Unknown type ${String(raw.type)}`);
            return z.NEVER;
          }
          const { type } = parsed.data as { type: string };
          const id = freeId(raw.id ?? type, ids);
          ids.add(id);
          return { id, ...(parsed.data as object) };
        });
      });
  }

  const strip = {
    id: z.string().regex(/^[\w-]{1,40}$/),
    level: movable(0, 2).default(1),
    mute: z.boolean().default(false),
    chain: modules(catalogue.effects, limits.chain).default([]),
  };
  const note = z.tuple([
    clamped(0, limits.loopBeats),
    clamped(0.02, limits.loopBeats),
    clamped(0, 127),
    clamped(0, 1),
  ]);
  const track = z.object({
    ...strip,
    kind: z.literal("track").default("track"),
    name: text(40).optional(),
    from: z.enum(["voice", "llm"]).catch("llm"),
    length: clamped(0.25, limits.loopBeats),
    sounds: z
      .array(z.object({ name: text(40), source: oneOf(catalogue.sources), notes: z.array(note).max(limits.notes) }))
      .min(1)
      .max(limits.sounds),
    sends: z.record(z.string(), movable(0, 1)).default({}),
  });
  const channel = z.union([
    z.object({ ...strip, kind: z.literal("bus") }),
    z.object({ ...strip, id: z.literal("master"), kind: z.literal("master") }),
    track.transform((value) => ({ ...value, name: value.name ?? value.id })),
  ]);

  const songSchema = z.object({
    format: z.literal(1),
    tempo: clamped(limits.tempo.min, limits.tempo.max),
    // Half beats, so 7/8 is 3.5.
    beatsPerBar: clamped(1, 12).transform((beats) => Math.round(beats * 2) / 2),
    swing: clamped(0, 1),
    key: text(40),
    harmony: text(600).default(""),
    direction: text(1000),
    moods: z
      .record(z.string().max(40), z.object({ value: clamped(0, 1), bars: clamped(0, 64).default(1) }))
      .refine((moods) => Object.keys(moods).length <= limits.moods, "Too many mood values"),
    channels: z.array(channel).superRefine((channels, context) => {
      const count = (kind: string) => channels.filter((one) => one.kind === kind).length;
      if (count("track") > limits.tracks) context.addIssue("Too many tracks");
      if (count("bus") > limits.buses) context.addIssue("Too many buses");
      if (count("master") !== 1) context.addIssue("A song has one master");
      if (new Set(channels.map(({ id }) => id)).size < channels.length) {
        context.addIssue("This id is already used");
      }
    }),
    scene: modules(catalogue.scene, limits.scene),
  });

  /** Moves numbers inside their limits and fills missing values. Throws if the song is not valid. */
  const check = (song: unknown) => songSchema.parse(song) as Song;

  /** Applies the operations that are correct and returns the others with a reason. */
  function apply(song: Song, operations: unknown[]) {
    const refused: Refused[] = [];
    let result = song;
    operations.forEach((raw, index) => {
      try {
        if (index >= limits.operations) throw new Error("Too many operations");
        result = check(edit(result, operationSchema.parse(raw)));
      } catch (error) {
        refused.push({ operation: raw, reason: reasonOf(error) });
      }
    });
    return { song: withoutDeadLinks(result), refused };
  }

  /** What pointed to a removed track, bus or mood value goes back to its base value. */
  function withoutDeadLinks(song: Song): Song {
    const names = {
      track: new Set(song.channels.filter(({ kind }) => kind === "track").map(({ id }) => id)),
      mood: new Set(Object.keys(song.moods)),
    };
    const buses = new Set(song.channels.filter(({ kind }) => kind === "bus").map(({ id }) => id));
    const isDead = (moved: Moved) => {
      const entry = catalogue.signals.find(({ id }) => id === moved.signal)!;
      return Object.entries(entry.params).some(
        ([name, param]) => "ref" in param && !names[param.ref].has(String(moved[name])),
      );
    };
    const clean = <T extends object>(values: T) =>
      Object.fromEntries(
        Object.entries(values).map(([name, value]) => [
          name,
          isMoved(value) && isDead(value) ? value.base : value,
        ]),
      ) as T;

    return {
      ...song,
      scene: song.scene.map(clean),
      channels: song.channels.map((channel) => {
        const one = clean(channel);
        const chain = one.chain.map(clean);
        if (one.kind !== "track") return { ...one, chain };
        const sends = Object.entries(clean(one.sends)).filter(([bus]) => buses.has(bus));
        return { ...one, chain, sends: Object.fromEntries(sends) };
      }),
    };
  }

  return { check, apply };
}

function freeId(wanted: string, used: Set<string>) {
  let id = wanted;
  for (let i = 2; used.has(id); i++) id = `${wanted}-${i}`;
  return id;
}

function reasonOf(error: unknown) {
  if (!(error instanceof z.ZodError)) return String((error as Error).message);
  const { path, message } = error.issues[0];
  return [path.join("/"), message].filter(Boolean).join(": ");
}

/** Lists are read by id, or by name for the sounds of a track. */
const indexOf = (list: { id?: string; name?: string }[], name: string) =>
  list.findIndex((one) => (one.id ?? one.name) === name);

function keyIn(parent: unknown, name: string): string | number {
  if (!Array.isArray(parent)) return name;
  const index = indexOf(parent, name);
  if (index < 0) throw new Error(`"${name}" does not exist`);
  return index;
}

/** Returns a changed copy. The copy is not checked yet. */
function edit(song: Song, operation: Operation): unknown {
  const copy = structuredClone(song);
  const path = operation.at.split("/").filter(Boolean);
  if (path.length === 0) throw new Error("The address is empty");
  // An address can start with the id of a channel or of a part of the scene.
  if (!Object.hasOwn(copy, path[0])) {
    path.unshift(copy.scene.some(({ id }) => id === path[0]) ? "scene" : "channels");
  }
  const last = path.pop()!;

  let parent: unknown = copy;
  for (const name of path) {
    const next: unknown = (parent as Record<string, unknown>)[keyIn(parent, name)];
    if (typeof next !== "object" || next === null) throw new Error(`"${name}" has no parts`);
    parent = next;
  }
  const container = parent as Record<string | number, unknown>;

  if (operation.op === "add") {
    // "bass/chain" names the list. "bass/chain/echo" also names the new part.
    if (Array.isArray(container[last])) {
      container[last].push(operation.value);
      return copy;
    }
    if (Array.isArray(container) && isObject(operation.value) && indexOf(container, last) < 0) {
      container.push({ id: last, name: last, ...operation.value });
      return copy;
    }
  }
  const key = keyIn(container, last);
  if (operation.op === "remove") {
    if (!Object.hasOwn(container, key)) throw new Error(`"${last}" does not exist`);
    if (Array.isArray(container)) container.splice(Number(key), 1);
    else delete container[key];
    return copy;
  }
  const value = operation.op === "add" ? operation.value : operation.to;
  const old = container[key];
  container[key] = isObject(old) && isObject(value) ? { ...old, ...value } : value;
  return copy;
}
