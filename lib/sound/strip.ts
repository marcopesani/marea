import * as Tone from "tone";
import { catalogue, loader } from "@/lib/catalogue";
import { secondsPerBeat, valueAt } from "@/lib/catalogue/timeline";
import type { Effect, LiveParam, Moment, Settings, Source } from "@/lib/catalogue/types";
import { type Entry, isNumber } from "@/lib/core/entry";
import type { Channel, Song, Settings as SongSettings, Value } from "@/lib/core/song";

export const sources = loader(catalogue.sources);
export const effects = loader(catalogue.effects);

/** Old notes and echoes end in this time, then the old part is deleted. */
const TAIL_SECONDS = 4;
const FADE_SECONDS = 0.05;

const later = (seconds: number, run: () => void) => Tone.getContext().setTimeout(run, seconds);

/** Moves one parameter along a value of the song, one short slice of time after the other. */
class Mover {
  private last?: number;
  private until = -1;
  constructor(
    private param: LiveParam,
    public value: Value,
    private limits?: { min: number; max: number },
  ) {}

  move(moment: Moment, start: number, end: number) {
    const next = Number(valueAt(this.value, moment, this.limits));
    if (next === this.last) return;
    // The first slice, or the first after a rest, needs a known start point.
    if (this.until !== start) this.param.setValueAtTime(this.last ?? next, start);
    this.param.linearRampToValueAtTime(next, end);
    this.last = next;
    this.until = end;
  }
}

/** The values that need a new part when they change. A live value is not one of them. */
function fixedSettings(entry: Entry, settings: SongSettings, song: Song) {
  const fixed: Settings = {};
  for (const [name, param] of Object.entries(entry.params)) {
    if (isNumber(param) && param.live) continue;
    const value = settings[name] as number | string;
    fixed[name] = isNumber(param) && param.unit === "beats" ? Number(value) * secondsPerBeat(song) : value;
  }
  return fixed;
}

const entryOf = (entries: readonly Entry[], type: string) => entries.find(({ id }) => id === type)!;

/** A channel that plays: sources, then the chain of effects, then the level. */
export class Strip {
  readonly input = new Tone.Gain();
  readonly output = new Tone.Gain(0);
  private level = new Mover(this.output.gain, 0, { min: 0, max: 2 });
  private chainKey?: string;
  private closeChain: (time: number) => void = () => {};
  private chain: Map<string, Mover>[] = [];
  private sounds = new Map<string, { key: string; source: Source }>();
  private sends = new Map<string, { gain: Tone.Gain; mover: Mover }>();

  /** Makes the strip play this channel from `time` on, and touches only what is different. */
  update(channel: Channel, song: Song, time: number, busInput: (id: string) => Tone.Gain) {
    this.level.value = channel.mute ? 0 : channel.level;
    this.updateChain(channel, song, time);
    if (channel.kind !== "track") return;
    this.updateSounds(channel, song);
    this.updateSends(channel.sends, busInput);
  }

  private updateChain({ chain }: Channel, song: Song, time: number) {
    const parts = chain.map((settings) => {
      const entry = entryOf(catalogue.effects, settings.type);
      return { entry, settings, fixed: fixedSettings(entry, settings, song) };
    });
    const key = JSON.stringify(parts.map(({ entry, fixed }) => [entry.id, fixed]));
    if (key !== this.chainKey) {
      this.chainKey = key;
      this.closeChain(time);
      this.openChain(parts, time);
    }
    this.chain.forEach((movers, i) => movers.forEach((mover, name) => (mover.value = parts[i].settings[name])));
  }

  private openChain(parts: { entry: Entry; settings: SongSettings; fixed: Settings }[], time: number) {
    const gate = new Tone.Gain(0);
    const built = parts.map(({ entry, settings, fixed }): Effect => {
      const live = Object.fromEntries(
        Object.entries(entry.params).flatMap(([name, param]) => {
          const value = settings[name];
          if (!isNumber(param) || !param.live) return [];
          return [[name, typeof value === "object" ? value.base : value]];
        }),
      );
      return effects.get(entry.id)({ ...fixed, ...live });
    });
    this.input.connect(gate);
    const last = built.reduce<Tone.ToneAudioNode>((from, effect) => {
      from.connect(effect.input);
      return effect.output;
    }, gate);
    last.connect(this.output);
    gate.gain.setValueAtTime(0, time).linearRampToValueAtTime(1, time + 0.005);

    this.chain = built.map(({ live }, i) => {
      const { params } = parts[i].entry;
      return new Map(
        Object.entries(live).map(([name, param]) => {
          const limits = params[name] as { min: number; max: number };
          return [name, new Mover(param, 0, limits)];
        }),
      );
    });
    this.closeChain = (end) => {
      gate.gain.setValueAtTime(1, end).linearRampToValueAtTime(0, end + FADE_SECONDS);
      later(end - Tone.immediate() + TAIL_SECONDS, () => [gate, ...built].forEach((node) => node.dispose()));
    };
  }

  private updateSounds({ sounds }: Channel & { kind: "track" }, song: Song) {
    const wanted = new Map(sounds.map((sound) => [sound.name, sound.source]));
    for (const [name, { source }] of this.sounds) {
      if (!wanted.has(name)) this.retire(name, source);
    }
    for (const [name, settings] of wanted) {
      const fixed = fixedSettings(entryOf(catalogue.sources, settings.type), settings, song);
      const key = JSON.stringify([settings.type, fixed]);
      const old = this.sounds.get(name);
      if (old?.key === key) continue;
      if (old) this.retire(name, old.source);
      const source = sources.get(settings.type)(fixed);
      source.output.connect(this.input);
      this.sounds.set(name, { key, source });
    }
  }

  private retire(name: string, source: Source) {
    this.sounds.delete(name);
    later(TAIL_SECONDS, () => source.dispose());
  }

  private updateSends(wanted: Record<string, Value>, busInput: (id: string) => Tone.Gain) {
    for (const [bus, { gain }] of this.sends) {
      if (bus in wanted) continue;
      gain.dispose();
      this.sends.delete(bus);
    }
    for (const [bus, value] of Object.entries(wanted)) {
      const old = this.sends.get(bus);
      if (old) {
        old.mover.value = value;
        continue;
      }
      const gain = new Tone.Gain(0).connect(busInput(bus));
      this.output.connect(gain);
      this.sends.set(bus, { gain, mover: new Mover(gain.gain, value, { min: 0, max: 1 }) });
    }
  }

  move(moment: Moment, start: number, end: number) {
    this.level.move(moment, start, end);
    this.chain.forEach((movers) => movers.forEach((mover) => mover.move(moment, start, end)));
    this.sends.forEach(({ mover }) => mover.move(moment, start, end));
  }

  play(sound: string, ...note: Parameters<Source["play"]>) {
    this.sounds.get(sound)!.source.play(...note);
  }

  /** Fades out at `time`. Everything is deleted when the last notes have ended. */
  close(time: number) {
    this.closeChain(time);
    later(time - Tone.immediate() + TAIL_SECONDS, () => {
      this.sounds.forEach(({ source }) => source.dispose());
      this.sends.forEach(({ gain }) => gain.dispose());
      this.input.dispose();
      this.output.dispose();
    });
  }
}
