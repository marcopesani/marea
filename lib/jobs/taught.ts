import "server-only";
import { catalogue } from "@/lib/catalogue";
import { songRules } from "@/lib/core/rules";
import type { Song } from "@/lib/core/song";
import { compile } from "@/lib/music/compile";
import { heardIn } from "@/lib/music/ear";
import { chooseOne, chosenIn, takesFor } from "@/lib/music/listener";
import { school } from "@/lib/music/school";
import { findPages, pagesFor } from "@/lib/music/songbook";
import { viewOf } from "@/lib/music/view";
import { readAnswer } from "./answer";
import { ask, type Reply } from "./ask";
import type { Model } from "./models";
import { writePrompt } from "./prompt";

/** Lines of notes are short. A longer answer is the model repeating itself without end. */
const MAX_TOKENS = 6_000;
/** A model that thinks before it writes, such as the teacher of the songbook, needs more. */
const MAX_THINKING_TOKENS = 14_000;
/** The taught model was tested on these fast providers. The others are only a reserve. */
const FAST = { order: ["coreweave/fp8", "parasail/fp8", "fireworks", "krea/fp8"], allow_fallbacks: true };
const TAKES = 3;
const NOTHING = { outputTokens: 0, reasoningTokens: 0, dollars: 0 };

const rules = songRules(catalogue);
export type Taught = Model & { taught: string };

/** A taught model opens the songbook, writes a few takes at the same time, and a listener chooses one. */
export async function writeTaught(model: Taught, song: Song, spoken: string | ArrayBuffer) {
  if (typeof spoken !== "string") throw new Error(`${model.name} cannot hear a voice`);
  const { pages, spent } = await openBook(model, spoken);
  const tries = await Promise.allSettled(Array.from({ length: TAKES }, () => take(model, song, spoken, pages)));
  const takes = tries.flatMap((one) => (one.status === "fulfilled" ? [one.value] : []));
  if (!takes.length) throw (tries[0] as PromiseRejectedResult).reason;
  const good = takes.filter(({ answer, made }) => answer && made && made.refused.length < answer.operations.length);
  const choice = await choose(model, song, spoken, good.map(({ made }) => made!.song));
  const { answer, made } = good[choice.index] ?? takes[0];
  return { answer, made, ...sum([spent, choice.spent, ...takes.map((one) => one.spent)]) };
}

/** The pages of the songbook that help with this request. Without them the model still works. */
async function openBook({ taught }: Taught, request: string) {
  try {
    const { text, ...spent } = await ask({
      model: taught, effort: "none", provider: FAST, instructions: findPages, content: request, maxOutputTokens: 60,
    });
    return { pages: pagesFor(text), spent };
  } catch (error) {
    console.warn("The songbook stayed closed:", error);
    return { pages: "", spent: NOTHING };
  }
}

export async function take({ taught, effort, name }: Taught, song: Song, request: string, pages: string) {
  const { text, ...spent } = await ask({
    model: taught,
    effort,
    provider: FAST,
    instructions: writePrompt(catalogue, school),
    content: [
      `The song that plays now:\n${JSON.stringify(viewOf(song))}`,
      heardIn(song),
      pages,
      `The request:\n${request}`,
    ].filter(Boolean).join("\n\n"),
    maxOutputTokens: effort === "none" ? MAX_TOKENS : MAX_THINKING_TOKENS,
  });
  const answer = readAnswer(text);
  if (!answer) console.warn(name, "gave no valid answer:", text);
  return { answer, made: answer ? compile(song, answer.operations, rules.apply) : undefined, spent };
}

/** The best of the takes. When nobody can choose, the first one is as good as the others. */
async function choose({ listener }: Taught, before: Song, request: string, songs: Song[]) {
  const nothing = { index: 0, spent: NOTHING };
  if (songs.length < 2 || !listener) return nothing;
  try {
    const { text, ...spent } = await ask({
      model: listener, effort: "low", instructions: chooseOne, content: takesFor(before, request, songs), maxOutputTokens: 4_000,
    });
    return { index: chosenIn(text, songs.length), spent };
  } catch (error) {
    console.warn("The listener did not choose:", error);
    return nothing;
  }
}

const sum = (parts: Omit<Reply, "text">[]) =>
  parts.reduce((all, one) => ({
    outputTokens: all.outputTokens + one.outputTokens,
    reasoningTokens: all.reasoningTokens + one.reasoningTokens,
    dollars: all.dollars + one.dollars,
  }));
