import type { AudioEvent, LogEntry } from "./studio";

export type Session = { bpm: number; outputLatencyMs: number | null; log: LogEntry[]; timeline: AudioEvent[] };

const CLOCK = "Milliseconds of the audio clock. Zero is the first beat.";

/** All commands with their times, and the song after each change. */
export const logJson = ({ bpm, outputLatencyMs, log }: Session) =>
  JSON.stringify(
    {
      clock: CLOCK,
      bpm,
      // Time from the audio graph to the speaker. It is not part of audioApplyMs.
      outputLatencyMs,
      commands: log.toSorted((a, b) => a.promptStartMs - b.promptStartMs || a.id - b.id),
      snapshots: log
        .filter(({ audioApplyMs }) => audioApplyMs !== null)
        .toSorted((a, b) => a.audioApplyMs! - b.audioApplyMs! || a.promptStartMs - b.promptStartMs)
        .map(({ id, audioApplyMs, songAfter }) => ({ atMs: audioApplyMs, afterCommand: id, song: songAfter })),
    },
    null,
    2,
  );

/** Prompts and sounds in one list, on the same clock. */
export const timelineJson = ({ log, timeline }: Session) =>
  JSON.stringify(
    {
      clock: CLOCK,
      events: [
        ...log.flatMap(({ id, text, promptStartMs, audioApplyMs }) => [
          { atMs: promptStartMs, lane: "prompt", command: id, text },
          ...(audioApplyMs === null ? [] : [{ atMs: audioApplyMs, lane: "change", command: id, text }]),
        ]),
        ...timeline.map((event) => ({ ...event, lane: "audio" })),
      ].sort((a, b) => a.atMs - b.atMs),
    },
    null,
    2,
  );
