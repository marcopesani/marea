import { type Command, type Grid, parseMelody, parseText, type SungNote } from "./commands";
import {
  leaves,
  type Origins,
  type Patch,
  type Score,
  scoreOf,
  type Song,
  STEPS_PER_BAR,
  STEPS_PER_BEAT,
  type Track,
  TRACKS,
  write,
} from "./song";
import { createBand, type Voice } from "./voices";

export type Request = {
  source: "voice" | "typed" | "button" | "melody" | "test";
  text: string;
  /** Sung notes. Without them the text is the command. */
  notes?: SungNote[];
  /** When the person started, on the clock of the studio. */
  promptStartMs?: number;
};
export type Parser = (request: Request, song: Song) => Promise<Command | undefined>;

export type LogEntry = {
  id: number;
  source: Request["source"];
  text: string;
  status: "parsing" | "waiting" | "applied" | "replaced" | "not understood" | "failed";
  promptStartMs: number;
  /** The parser is ready. */
  parsedMs: number | null;
  /** The change reaches the audio output: the time given to the audio graph. */
  audioApplyMs: number | null;
  processingMs: number | null;
  quantizationWaitMs: number | null;
  patch: Patch | null;
  /** The tracks that sound different from `audioApplyMs` on. */
  changedTracks: Track[];
  /** The song right after this command. */
  songAfter: Song | null;
};

/** Something the audio graph was told to do. */
export type AudioEvent = { atMs: number; track: Track } & (
  | { kind: "note"; instrument: string; pitch: number; durationMs: number }
  | { kind: "stop" }
);

export const parseLocally: Parser = async ({ text, notes }, song) =>
  notes?.length ? parseMelody(notes, song) : parseText(text, song);

/** Notes are planned this far ahead, so a busy page does not make holes in the music. */
const AHEAD_SECONDS = 0.25;
/** A change needs this much time before its beat. With less, it waits for the next one. */
const LEAD_SECONDS = 0.01;
const LATE_SECONDS = 0.05;
const MAX_EVENTS = 20000;
const GRID_STEPS: Record<Grid, number> = { beat: STEPS_PER_BEAT, bar: STEPS_PER_BAR };

type Playing = { track: Track; start: number; end: number; voice: Voice; event: AudioEvent & { kind: "note" } };
type Waiting = { entry: LogEntry; patch: Patch; step: number };
/** From this step on, steps have this length. */
type Tempo = { step: number; time: number; stepSeconds: number };

const round = (ms: number) => Math.round(ms * 1000) / 1000;
const stepSeconds = (bpm: number) => 60 / bpm / STEPS_PER_BEAT;
const isSame = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

export class Studio {
  readonly band;
  song: Song;
  score: Score;
  log: LogEntry[] = [];
  /** Notes that were not ready in time. */
  lateNotes = 0;
  onChange?: () => void;

  private readonly zero: number;
  private readonly parse: Parser;
  private origins: Origins = { chords: 0, leadMelody: 0 };
  private tempos: Tempo[];
  private nextStep = 0;
  private waiting: Waiting[] = [];
  private playing: Playing[] = [];
  private events: AudioEvent[] = [];
  /** Which prompt wrote each value last. */
  private writtenBy = new Map<string, number>();

  /** The clock of the context is the only clock. Its zero is the first beat, `startIn` seconds from now. */
  constructor(
    private readonly context: BaseAudioContext,
    { song, parse = parseLocally, startIn = 0 }: { song: Song; parse?: Parser; startIn?: number },
  ) {
    this.band = createBand(context);
    this.song = song;
    this.score = scoreOf(song, this.origins);
    this.parse = parse;
    this.zero = context.currentTime + startIn;
    this.tempos = [{ step: 0, time: this.zero, stepSeconds: stepSeconds(song.bpm) }];
  }

  now() {
    return Math.max(0, this.toMs(this.context.currentTime));
  }

  /** The step that sounds now, or -1 before the first one. */
  currentStep() {
    return Math.floor(this.stepAt(this.context.currentTime));
  }

  /** Takes a command at any time. Commands can overlap: a slow one does not hold the others. */
  async send(request: Request) {
    const entry: LogEntry = {
      id: this.log.length + 1,
      source: request.source,
      text: request.text,
      status: "parsing",
      promptStartMs: round(request.promptStartMs ?? this.now()),
      parsedMs: null,
      audioApplyMs: null,
      processingMs: null,
      quantizationWaitMs: null,
      patch: null,
      changedTracks: [],
      songAfter: null,
    };
    this.log.push(entry);
    this.onChange?.();
    try {
      const command = await this.parse(request, this.songWithWaiting());
      this.finishParsing(entry, command ? "waiting" : "not understood");
      if (command) this.queue(entry, command);
    } catch {
      this.finishParsing(entry, "failed");
    }
    this.onChange?.();
  }

  /** Plans the next notes. Call it more often than every AHEAD_SECONDS. */
  tick() {
    const until = this.context.currentTime + AHEAD_SECONDS;
    while (this.timeOf(this.nextStep) < until) {
      this.applyChanges(this.nextStep);
      this.playStep(this.nextStep, TRACKS);
      this.nextStep++;
    }
    this.playing = this.playing.filter(({ end }) => end > this.context.currentTime);
    if (this.events.length > MAX_EVENTS) this.events = this.events.slice(-MAX_EVENTS / 2);
  }

  /** What the audio graph played until now, in order. */
  timeline() {
    const now = this.now();
    return this.events.filter(({ atMs }) => atMs <= now).sort((a, b) => a.atMs - b.atMs);
  }

  private finishParsing(entry: LogEntry, status: LogEntry["status"]) {
    entry.status = status;
    entry.parsedMs = round(this.now());
    entry.processingMs = round(entry.parsedMs - entry.promptStartMs);
  }

  private queue(entry: LogEntry, { patch, grid }: Command) {
    entry.patch = patch;
    const step = this.nextBoundary(grid);
    this.waiting.push({ entry, patch, step });
    // This boundary is already planned, but it has not sounded yet: plan it again.
    if (step < this.nextStep) this.applyChanges(step);
  }

  private songWithWaiting() {
    return this.inPromptOrder(this.waiting).reduce((song, { patch }) => write(song, leaves(patch)), this.song);
  }

  private inPromptOrder(waiting: Waiting[]) {
    return waiting.toSorted((a, b) => a.entry.promptStartMs - b.entry.promptStartMs || a.entry.id - b.entry.id);
  }

  private nextBoundary(grid: Grid) {
    const size = GRID_STEPS[grid];
    const step = this.stepAt(this.context.currentTime + LEAD_SECONDS);
    // 1e-6 forgives the rounding of the division.
    return Math.max(0, Math.ceil(step / size - 1e-6) * size);
  }

  private applyChanges(step: number) {
    const due = this.inPromptOrder(this.waiting.filter((one) => one.step === step));
    if (due.length === 0) return;
    this.waiting = this.waiting.filter((one) => one.step !== step);

    const time = this.timeOf(step);
    const changed = new Set<Track>();
    for (const { entry, patch } of due) {
      const tracks = this.writeSong(patch, entry.promptStartMs, step, time);
      tracks?.forEach((track) => changed.add(track));
      entry.status = tracks ? "applied" : "replaced";
      entry.changedTracks = tracks ?? [];
      entry.audioApplyMs = round(this.toMs(time));
      entry.quantizationWaitMs = round(entry.audioApplyMs - entry.parsedMs!);
      entry.songAfter = this.song;
    }

    for (const track of changed) {
      this.stopTrack(track, time);
      this.playHeldNotes(track, step);
    }
    for (let planned = step; planned < this.nextStep; planned++) this.playStep(planned, [...changed]);
    this.onChange?.();
  }

  /** Writes the values that no newer prompt has written. Gives the tracks that change, or nothing if all values were old. */
  private writeSong(patch: Patch, promptStartMs: number, step: number, time: number): Track[] | undefined {
    const values = leaves(patch).filter(({ path }) => (this.writtenBy.get(path.join()) ?? 0) <= promptStartMs);
    if (values.length === 0) return;
    for (const { path } of values) this.writtenBy.set(path.join(), promptStartMs);

    const before = { song: this.song, score: this.score };
    this.song = write(this.song, values);
    if (!isSame(before.song.chords, this.song.chords)) this.origins.chords = step;
    if (!isSame(before.song.leadMelody, this.song.leadMelody)) this.origins.leadMelody = step;
    this.score = scoreOf(this.song, this.origins);

    if (before.song.bpm !== this.song.bpm) {
      this.tempos.push({ step, time, stepSeconds: stepSeconds(this.song.bpm) });
      return [...TRACKS];
    }
    return TRACKS.filter((track) => !isSame(before.score[track], this.score[track]));
  }

  private stopTrack(track: Track, time: number) {
    for (const one of this.playing) {
      if (one.track !== track || one.end <= time) continue;
      one.voice.stop(time);
      one.end = time;
      one.event.durationMs = round(this.toMs(time) - one.event.atMs);
    }
    const atMs = round(this.toMs(time));
    this.events = this.events.filter((event) => event.track !== track || event.atMs < atMs);
    if (this.score[track].notes.length === 0) this.events.push({ atMs, track, kind: "stop" });
  }

  /** Notes that started before `step` and are still sounding start again, so a change is heard at once. */
  private playHeldNotes(track: Track, step: number) {
    const { origin, loop, notes } = this.score[track];
    const at = (((step - origin) % loop) + loop) % loop;
    for (const [start, steps, pitch, loudness] of notes) {
      if (start < at && start + steps > at) this.playNote(track, step, start + steps - at, pitch, loudness);
    }
  }

  private playStep(step: number, tracks: readonly Track[]) {
    for (const track of tracks) {
      const { origin, loop, notes } = this.score[track];
      const at = (((step - origin) % loop) + loop) % loop;
      for (const [start, steps, pitch, loudness] of notes) {
        if (start === at) this.playNote(track, step, steps, pitch, loudness);
      }
    }
  }

  private playNote(track: Track, step: number, steps: number, pitch: number, loudness: number) {
    const time = this.timeOf(step);
    const late = this.context.currentTime - time;
    if (late > 0) this.lateNotes++;
    if (late > LATE_SECONDS) return;
    const { instrument } = this.score[track];
    const seconds = steps * stepSeconds(this.song.bpm);
    const voice = this.band.play(track, instrument, { time, seconds, steps, pitch, loudness });
    const event = {
      kind: "note" as const,
      atMs: round(this.toMs(time)),
      track,
      instrument,
      pitch,
      durationMs: round(seconds * 1000),
    };
    this.events.push(event);
    // Release times are shorter than a second, so this end is after the last sound.
    this.playing.push({ track, start: time, end: time + seconds + 1, voice, event });
  }

  private toMs(time: number) {
    return (time - this.zero) * 1000;
  }

  private timeOf(step: number) {
    const tempo = this.tempos.findLast((one) => one.step <= step)!;
    return tempo.time + (step - tempo.step) * tempo.stepSeconds;
  }

  private stepAt(time: number) {
    const tempo = this.tempos.findLast((one) => one.time <= time) ?? this.tempos[0];
    return tempo.step + (time - tempo.time) / tempo.stepSeconds;
  }
}
