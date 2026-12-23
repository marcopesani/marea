import type { Song, Value } from "@/lib/core/song";
import { viewOf } from "@/lib/music/view";

const text = (value: Value): string =>
  typeof value === "object" ? Object.values(value).flat().join(",").replace(/([\d.]{5})\d+/g, "$1") : String(value);
const settings = ({ type, ...values }: Record<string, unknown>) =>
  `${type}(${Object.entries(values).filter(([name]) => name !== "id").map(([name, value]) => `${name} ${text(value as Value)}`).join("; ")})`;

/** The song as a page that a musician can read. Parts that did not change since `before` are marked. */
export function score(song: Song, before?: Song) {
  const { tempo, beatsPerBar, swing, key } = song;
  const lines = [`Tempo ${tempo}, ${beatsPerBar} beats per bar, swing ${swing}, key ${key || "not said"}`];
  if (before) for (const old of before.channels) if (!song.channels.some(({ id }) => id === old.id)) lines.push(`Removed: ${old.id}`);
  const old = before && viewOf(before);
  for (const channel of viewOf(song).channels) {
    const same = old?.channels.find(({ id }) => id === channel.id);
    if (JSON.stringify(same) === JSON.stringify(channel)) lines.push(`(${channel.id}: as before)`);
    lines.push(`${channel.id}: ${"length" in channel ? `loop of ${channel.length} beats, ` : ""}level ${text(channel.level)}${channel.mute ? ", muted" : ""}${channel.chain.length ? `, effects ${channel.chain.map(settings).join(" > ")}` : ""}`);
    if (!("sounds" in channel)) continue;
    for (const { name, source, notes } of channel.sounds) lines.push(`  ${name}, ${settings(source)}:\n    ${notes}`);
  }
  return lines.join("\n");
}
