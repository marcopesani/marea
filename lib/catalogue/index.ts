import type { Catalogue } from "@/lib/core/entry";
import { chorus } from "./effects/chorus/entry";
import { crush } from "./effects/crush/entry";
import { drive } from "./effects/drive/entry";
import { echo } from "./effects/echo/entry";
import { eq } from "./effects/eq/entry";
import { filter } from "./effects/filter/entry";
import { pan } from "./effects/pan/entry";
import { reverb } from "./effects/reverb/entry";
import { volume } from "./effects/volume/entry";
import { disc } from "./scene/disc/entry";
import { particles } from "./scene/particles/entry";
import { ridge } from "./scene/ridge/entry";
import { shapes } from "./scene/shapes/entry";
import { sky } from "./scene/sky/entry";
import { hits } from "./signals/hits";
import { mood } from "./signals/mood";
import { steps } from "./signals/steps";
import { wave } from "./signals/wave";
import { am } from "./sources/am/entry";
import { fm } from "./sources/fm/entry";
import { membrane } from "./sources/membrane/entry";
import { metal } from "./sources/metal/entry";
import { mono } from "./sources/mono/entry";
import { noise } from "./sources/noise/entry";
import { pluck } from "./sources/pluck/entry";
import { synth } from "./sources/synth/entry";

/** A new part is one new folder and one line here. */
export const catalogue = {
  sources: [synth, fm, am, mono, membrane, metal, noise, pluck],
  effects: [volume, filter, eq, drive, crush, echo, reverb, chorus, pan],
  signals: [wave, hits, steps, mood],
  scene: [sky, disc, ridge, particles, shapes],
} satisfies Catalogue;

/** Loads the code of a part. */
export function loader<Build>(entries: readonly { id: string; build(): Promise<{ default: Build }> }[]) {
  const loaded = new Map<string, Build>();
  return {
    async load(types: Iterable<string>) {
      await Promise.all(
        entries
          .filter(({ id }) => new Set(types).has(id) && !loaded.has(id))
          .map(async ({ id, build }) => loaded.set(id, (await build()).default)),
      );
    },
    get: (type: string) => loaded.get(type)!,
  };
}
