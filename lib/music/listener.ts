import type { Song } from "@/lib/core/song";
import { score } from "./score";

/** What a listener looks for when a musician plays several takes. */
export const chooseOne = `You are a record producer with many hits and a professor of harmony. A musician gives you several versions of the same looping song. All answer the same request from a person at a party. Choose the one that you would release.
Look for: the request is clear at once; what the person did not ask to change is still there (a small wish stays small, an old melody stays); no notes that clash between bass, chords and melody, bar by bar; a melody that people remember, with breath and different rhythms; the true groove of the style; a form with development; sounds that tell the place. Silent parts, clutter and clichés are faults.
"@2" means beat 2 of the bar, "A3:1.5!" is a note of 1.5 beats, loud ("?" is soft). "|" is a bar line. In drum grids X is loud, x normal, o soft.
Answer with one JSON object: {"faults": {"1": worst fault of version 1 in 12 words, "2": ...}, "best": number of the best version}`;

export const takesFor = (before: Song, request: string, songs: Song[]) =>
  [
    `# The song before\n${score(before)}`,
    `# The request\n${request}`,
    ...songs.map((song, index) => `# Version ${index + 1}\n${score(song, before)}`),
  ].join("\n\n");

/** The place of the chosen version in the list. The first one if the answer names none of them. */
export function chosenIn(answer: string, count: number): number {
  const best = Number(answer.match(/"best":\s*"?(\d+)/)?.[1]);
  return best >= 1 && best <= count ? best - 1 : 0;
}
