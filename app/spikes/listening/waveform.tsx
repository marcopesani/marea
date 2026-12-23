"use client";

import { type RefObject, useMemo } from "react";
import type { Hit } from "@/lib/listening/hits";
import type { Kind } from "@/lib/listening/model";

const COLUMNS = 600;
const MIDDLE = 50;
export const colors: Record<Kind, string> = { kick: "#c2410c", snare: "#1d4ed8", hat: "#15803d" };

function outline(samples: Float32Array) {
  const size = samples.length / COLUMNS;
  const peaks = Array.from({ length: COLUMNS }, (_, i) =>
    samples.subarray(i * size, (i + 1) * size).reduce((top, x) => Math.max(top, Math.abs(x)), 0),
  );
  const loudest = Math.max(...peaks, 1e-6);
  return peaks.map((peak, i) => `M${i} ${MIDDLE - (peak / loudest) * 45}V${MIDDLE + (peak / loudest) * 45}`).join("");
}

export function Waveform({
  recording,
  hits,
  playhead,
}: {
  recording: AudioBuffer;
  hits: Hit[];
  playhead: RefObject<SVGLineElement | null>;
}) {
  const path = useMemo(() => outline(recording.getChannelData(0)), [recording]);
  const toX = (seconds: number) => (seconds / recording.duration) * COLUMNS;
  return (
    <svg
      viewBox={`0 0 ${COLUMNS} 100`}
      preserveAspectRatio="none"
      className="h-32 w-full"
      role="img"
      aria-label={`Your recording with ${hits.length} hits`}
    >
      <path d={path} stroke="#a3a3a3" />
      {hits.map(({ time, kind }) => (
        <line
          key={time}
          x1={toX(time)}
          x2={toX(time)}
          y1={0}
          y2={100}
          stroke={colors[kind]}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <line ref={playhead} y1={0} y2={100} stroke="currentColor" strokeWidth={3} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
