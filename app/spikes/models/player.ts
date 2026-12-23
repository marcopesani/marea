import { type RefObject, useEffect, useRef, useState } from "react";
import type { Song } from "@/lib/core/song";
import { drawScene, loadScene } from "@/lib/scene/scene";
import type { createEngine } from "@/lib/sound/engine";

type Engine = ReturnType<typeof createEngine>;

/** Connects the sound and the picture of one song to a canvas. */
export function usePlayer(song: Song, canvas: RefObject<HTMLCanvasElement | null>) {
  const engine = useRef<Engine>(null);
  const [playing, setPlaying] = useState(false);
  const [lateNotes, setLateNotes] = useState(0);

  useEffect(() => {
    void loadScene(song);
    void engine.current?.play(song);
  }, [song]);

  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function draw() {
      const now = engine.current?.now();
      const context = canvas.current?.getContext("2d");
      if (now && context) drawScene(context, now.bar, now.beat);
      setLateNotes(engine.current?.lateNotes() ?? 0);
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, canvas]);

  // Next.js hides a page that someone leaves and does not remove it, so the music must stop here.
  useEffect(
    () => () => {
      engine.current?.dispose();
      engine.current = null;
      setPlaying(false);
    },
    [],
  );

  async function toggle() {
    if (playing) await engine.current?.pause();
    else {
      // Tone.js loads with the first tap, because browsers allow sound only after one.
      engine.current ??= (await import("@/lib/sound/engine")).createEngine();
      await engine.current.play(song);
      await engine.current.resume();
    }
    setPlaying(!playing);
  }

  return { playing, lateNotes, toggle, duck: (on: boolean) => engine.current?.duck(on) };
}
