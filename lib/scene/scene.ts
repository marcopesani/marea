import { catalogue, loader } from "@/lib/catalogue";
import { type Bar, momentAt, valueAt } from "@/lib/catalogue/timeline";
import { isNumber } from "@/lib/core/entry";
import type { Song } from "@/lib/core/song";

const painters = loader(catalogue.scene);

export const loadScene = (song: Song) => painters.load(song.scene.map(({ type }) => type));

/** Draws the scene of the song at one moment. The first part of the list is the farthest. */
export function drawScene(context: CanvasRenderingContext2D, bar: Bar, beat: number) {
  const { width, height } = context.canvas;
  const moment = momentAt(bar, beat);
  for (const { type, ...settings } of bar.song.scene) {
    const draw = painters.get(type);
    // Still loading.
    if (!draw) continue;
    const { params } = catalogue.scene.find(({ id }) => id === type)!;
    const values = Object.fromEntries(
      Object.entries(params).map(([name, param]) => [
        name,
        valueAt(settings[name], moment, isNumber(param) ? param : undefined),
      ]),
    );
    context.save();
    draw(values, { context, width, height, beat });
    context.restore();
  }
}
