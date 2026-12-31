import { TRACKS } from "@/lib/disco/song";
import type { AudioEvent, LogEntry } from "@/lib/disco/studio";
import { COLORS } from "./floor";

const WINDOW_MS = 10000;
const WIDTH = 1000;
const ROW = 22;
const LEFT = 90;
const lanes = ["prompt", ...TRACKS];
const HEIGHT = lanes.length * ROW + 24;

export type ClockMoment = { nowMs: number; log: LogEntry[]; events: AudioEvent[] };

/** The last ten seconds: prompts on the first line, sounds below, all on the audio clock. */
export function ClockView({ nowMs, log, events }: ClockMoment) {
  const from = Math.max(0, nowMs - WINDOW_MS);
  const x = (atMs: number) => LEFT + ((atMs - from) / WINDOW_MS) * (WIDTH - LEFT);
  const y = (lane: string) => lanes.indexOf(lane) * ROW + ROW / 2;
  const seconds = Array.from({ length: 11 }, (_, i) => (Math.ceil(from / 1000) + i) * 1000).filter(
    (atMs) => atMs <= from + WINDOW_MS,
  );
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full min-w-[40rem]" role="img" aria-label="Prompts and sounds on the same clock">
        {seconds.map((atMs) => (
          <g key={atMs}>
            <line x1={x(atMs)} x2={x(atMs)} y1={0} y2={HEIGHT - 20} stroke="#3a322b" />
            <text x={x(atMs)} y={HEIGHT - 5} fill="#b9ab9a" fontSize={11} textAnchor="middle">
              {atMs}
            </text>
          </g>
        ))}
        {lanes.map((lane) => (
          <text key={lane} x={0} y={y(lane) + 4} fill="#f3efe4" fontSize={13}>
            {lane}
          </text>
        ))}
        {events
          .filter(({ atMs }) => atMs >= from)
          .map((event, i) =>
            event.kind === "note" ? (
              <rect key={i} x={x(event.atMs)} y={y(event.track) - 6} width={4} height={12} fill={COLORS[event.track]} />
            ) : null,
          )}
        {log
          .filter(({ promptStartMs }) => promptStartMs >= from)
          .map(({ id, promptStartMs, audioApplyMs }) => (
            <g key={id} stroke="#f3efe4">
              {audioApplyMs !== null && audioApplyMs <= nowMs && (
                <>
                  <line x1={x(promptStartMs)} x2={x(audioApplyMs)} y1={y("prompt")} y2={y("prompt")} strokeWidth={2} />
                  <line x1={x(audioApplyMs)} x2={x(audioApplyMs)} y1={y("prompt")} y2={HEIGHT - 20} strokeDasharray="3 4" />
                </>
              )}
              <circle cx={x(promptStartMs)} cy={y("prompt")} r={5} fill="#f3efe4" />
            </g>
          ))}
      </svg>
    </div>
  );
}
