import type { Song } from "@/lib/disco/song";
import { parseLocally, type Parser, Studio } from "@/lib/disco/studio";

const TICK_MS = 25;
/** Fast enough for the first word, slow enough not to click. */
const FADE_SECONDS = 0.02;

/** A timer in a worker keeps its speed when the tab is in the background. */
function startTimer(run: () => void) {
  const code = `setInterval(() => postMessage(0), ${TICK_MS})`;
  const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
  const worker = new Worker(url);
  worker.onmessage = run;
  return () => {
    worker.terminate();
    URL.revokeObjectURL(url);
  };
}

/** The studio on the speakers of this computer. Call it from a click, because browsers allow sound only then. */
export function startLive(song: Song, parserDelayMs: () => number) {
  const context = new AudioContext();
  const parse: Parser = async (request, current) => {
    const delay = parserDelayMs();
    if (delay > 0) await new Promise((done) => setTimeout(done, delay));
    return parseLocally(request, current);
  };
  const studio = new Studio(context, { song, parse, startIn: 0.1 });
  const volume = context.createGain();
  studio.band.output.connect(volume).connect(context.destination);
  studio.tick();
  const stopTimer = startTimer(() => studio.tick());
  return {
    studio,
    context,
    /** The song goes on without sound, so changes still land on their beat. */
    silence: (on: boolean) => volume.gain.setTargetAtTime(on ? 0 : 1, context.currentTime, FADE_SECONDS),
    resume: () => context.resume(),
    pause: () => context.suspend(),
    outputLatencyMs: () => (context.outputLatency ? Math.round(context.outputLatency * 1000) : null),
    close() {
      stopTimer();
      void context.close();
    },
  };
}
export type Live = ReturnType<typeof startLive>;
