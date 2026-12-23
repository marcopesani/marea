import * as Tone from "tone";
import { type Bar, momentAt, nextBar, secondsPerBeat, untilNote } from "@/lib/catalogue/timeline";
import type { Song } from "@/lib/core/song";
import { effects, sources, Strip } from "./strip";

/** Notes are planned this far ahead, so a page that is busy for a moment does not make them late. */
const AHEAD_SECONDS = 0.3;
/** Time moves in slices of 1/24 beat. Signals are read once per slice. */
const SLICES = 24;
const DUCKED = 0.15;
/** The limiter lets the first milliseconds of a loud hit pass, so the end of the chain keeps some room. */
const HEADROOM_DB = -3;

/** Swing makes the first half of each half beat longer. */
function swung(beat: number, swing: number) {
  const whole = Math.floor(beat * 2) / 2;
  const phase = (beat - whole) * 2;
  const middle = 0.5 + swing / 6;
  const moved = phase < 0.5 ? (phase / 0.5) * middle : middle + ((phase - 0.5) / 0.5) * (1 - middle);
  return whole + moved / 2;
}

/** Plays the newest song without a gap. Changes are heard at the next bar line. */
export function createEngine(context: Tone.BaseContext = new Tone.Context({ updateInterval: 0.05, lookAhead: 0 })) {
  Tone.setContext(context);
  const duck = new Tone.Gain(1);
  const limiter = new Tone.Limiter(-1);
  duck.chain(limiter, Tone.getDestination());
  Tone.getDestination().volume.value = HEADROOM_DB;

  const strips = new Map<string, Strip>();
  let latest: Song | undefined;
  let wanted: Song | undefined;
  let bars: Bar[] = [];
  /** Slices since the start of the current bar. */
  let slice = 0;
  let lateNotes = 0;

  const stripOf = (id: string) => {
    let strip = strips.get(id);
    if (!strip) {
      strip = new Strip();
      strips.set(id, strip);
      strip.output.connect(id === "master" ? duck : stripOf("master").input);
    }
    return strip;
  };

  function startBar(song: Song, beat: number, time: number) {
    const previous = bars.at(-1);
    if (previous?.song !== song) {
      const ids = new Set(song.channels.map(({ id }) => id));
      for (const [id, strip] of strips) {
        if (ids.has(id)) continue;
        strip.close(time);
        strips.delete(id);
      }
      for (const channel of song.channels) {
        stripOf(channel.id).update(channel, song, time, (bus) => stripOf(bus).input);
      }
    }
    bars = [...bars.slice(-8), nextBar(song, beat, time, previous)];
    slice = 0;
  }

  /** The time of a slice of the current bar. */
  function timeOf(bar: Bar, beatInBar: number) {
    return bar.time + swung(beatInBar, bar.song.swing) * secondsPerBeat(bar.song);
  }

  function playSlice(bar: Bar) {
    const beat = bar.beat + slice / SLICES;
    const start = timeOf(bar, slice / SLICES);
    const end = timeOf(bar, (slice + 1) / SLICES);
    const moment = momentAt(bar, beat);
    for (const strip of strips.values()) strip.move(moment, start, end);

    for (const track of bar.song.channels) {
      if (track.kind !== "track") continue;
      for (const sound of track.sounds) {
        for (const [noteStart, length, pitch, loudness] of sound.notes) {
          if (noteStart >= track.length) continue;
          const wait = untilNote(noteStart, track.length, beat);
          if (wait * SLICES > 0.999) continue;
          const time = timeOf(bar, slice / SLICES + wait);
          if (time < Tone.immediate()) lateNotes++;
          const seconds = length * secondsPerBeat(bar.song);
          strips.get(track.id)!.play(sound.name, pitch, seconds, time, loudness);
        }
      }
    }
    slice++;
  }

  /** Plans everything that sounds before `until`. */
  function plan(until: number) {
    while (wanted) {
      const bar = bars.at(-1);
      if (!bar) startBar(wanted, 0, Tone.immediate() + 0.1);
      else if (slice >= bar.song.beatsPerBar * SLICES) {
        const { beatsPerBar } = bar.song;
        startBar(wanted, bar.beat + beatsPerBar, bar.time + beatsPerBar * secondsPerBeat(bar.song));
      } else if (timeOf(bar, slice / SLICES) < until) playSlice(bar);
      else return;
    }
  }

  const tick = () => plan(Tone.immediate() + AHEAD_SECONDS);

  return {
    plan,
    /** Loads the parts of the song, then plays it from the next bar line. The newest call wins. */
    async play(song: Song) {
      const chains = song.channels.flatMap(({ chain }) => chain);
      const sounds = song.channels.flatMap((one) => (one.kind === "track" ? one.sounds : []));
      latest = song;
      await Promise.all([
        effects.load(chains.map(({ type }) => type)),
        sources.load(sounds.map(({ source }) => source.type)),
      ]);
      if (latest === song) wanted = song;
    },
    async resume() {
      await context.resume();
      context.off("tick", tick).on("tick", tick);
    },
    pause: () => (context.rawContext as AudioContext).suspend(),
    /** Softer music while someone speaks. */
    duck: (on: boolean) => duck.gain.rampTo(on ? DUCKED : 1, 0.1),
    /** The bar and beat that people hear now. */
    now() {
      const { outputLatency = 0 } = context.rawContext as AudioContext;
      const time = context.immediate() - outputLatency;
      const bar = bars.findLast((one) => one.time <= time);
      return bar && { bar, beat: bar.beat + (time - bar.time) / secondsPerBeat(bar.song) };
    },
    lateNotes: () => lateNotes,
    dispose: () => context.dispose(),
  };
}
