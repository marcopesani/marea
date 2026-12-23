import type { Song } from "@/lib/core/song";
import { isDrum } from "./check";
import { textOf } from "./notation";

/** The song as the model reads it: the notes are lines of note names, not lists of numbers. */
export const viewOf = (song: Song) => ({
  ...song,
  channels: song.channels.map((channel) =>
    channel.kind !== "track"
      ? channel
      : {
          ...channel,
          sounds: channel.sounds.map((sound) => ({
            ...sound,
            notes: textOf(sound.notes, channel.length, song.beatsPerBar, isDrum(sound)),
          })),
        },
  ),
});
