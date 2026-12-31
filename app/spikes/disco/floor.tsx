import { type Score, STEPS_PER_BAR, type Track, TRACKS } from "@/lib/disco/song";

export const COLORS: Record<Track, string> = {
  kick: "#ff5a36",
  clap: "#ff8f1f",
  hats: "#ffc933",
  tambourine: "#ff4f9a",
  bass: "#2fc48d",
  harmony: "#38b6e8",
  lead: "#f3efe4",
};

/** The bar that plays now. Each row is a track and each tile is a sixteenth. */
export function Floor({ score, step }: { score: Score; step: number }) {
  const bar = Math.floor(Math.max(0, step) / STEPS_PER_BAR) * STEPS_PER_BAR;
  return (
    <div className="flex flex-col gap-1.5" aria-label="Notes of this bar" role="img">
      {TRACKS.toReversed().map((track) => {
        const { origin, loop, notes, instrument } = score[track];
        const start = (((bar - origin) % loop) + loop) % loop;
        const loudness = new Map(notes.map(([at, , , loud]) => [at - start, loud]));
        return (
          <div key={track} className="grid grid-cols-[5.5rem_1fr] items-center gap-3 sm:grid-cols-[8.5rem_1fr]">
            <span className={`truncate text-sm ${notes.length ? "" : "opacity-50"}`}>
              {track}
              {instrument !== track && <span className="hidden opacity-60 sm:inline"> {instrument}</span>}
            </span>
            <span className="grid grid-cols-16 gap-1 sm:gap-1.5">
              {Array.from({ length: STEPS_PER_BAR }, (_, i) => {
                const loud = loudness.get(i);
                const isNow = step === bar + i;
                return (
                  <span
                    key={i}
                    className="h-7 rounded-[3px] sm:h-9"
                    style={{
                      background: loud ? COLORS[track] : i % 4 === 0 ? "#3a322b" : "#2a241f",
                      opacity: loud && !isNow ? 0.25 + loud * 0.4 : 1,
                      boxShadow: loud && isNow ? `0 0 22px ${COLORS[track]}` : undefined,
                      outline: isNow && !loud ? "1px solid #6b5f53" : undefined,
                    }}
                  />
                );
              })}
            </span>
          </div>
        );
      })}
    </div>
  );
}
