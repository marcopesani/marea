import { readdirSync, readFileSync } from "node:fs";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateText } from "ai";
import { z } from "zod";
import type { Song } from "@/lib/core/song";
import { folderOf, inParallel, requests } from "./files";
import { score } from "@/lib/music/score";
import { starts } from "./starts";

const [one, other, set, judge = "google/gemini-4-neon"] = process.argv.slice(2);

const rules = `You are the head of the jury of a composition prize: a conservatory professor of harmony and arrangement, a record producer with many hits, and a film composer in one person. You compare two versions of the same looping song. Both answer the same request from a person at a party.

Listen in your head to what would really come out of the speakers. Then judge:
1. Request: does everyone in the room hear at once what the person asked for? A small wish must stay a small change. What the person did not ask to change should still be there or have a good reason to go.
2. Harmony: colour, direction, voice leading, no accidental clashes between the parts (count the beats and check which notes sound together).
3. Melody: a memorable idea, contour, breath, development. More notes are not better.
4. Rhythm and groove: kick and bass, syncopation, ghost notes, the right feel for the style.
5. Arrangement and sound: registers, depth, timbres that tell the place, movement over time, form.
6. Taste: would a great musician be proud of it? Punish clichés, clutter, random notes and things that do not belong together. Length and number of tracks are not quality.
"@2" means beat 2 of the bar, "A3:1.5!" is a note of 1.5 beats, loud ("?" is soft). "|" is a bar line. In drum grids X is loud, x normal, o soft. A line shorter than the loop repeats.
Answer with one JSON object: {"a": best and worst thing of version A in 30 words, "b": the same for B, "theory_errors_a": list of real mistakes with bar, "theory_errors_b": the same, "score_a": 0 to 10 with one decimal, "score_b": 0 to 10, "winner": "A" or "B"}`;

const verdictSchema = z.object({
  a: z.string(),
  b: z.string(),
  score_a: z.coerce.number(),
  score_b: z.coerce.number(),
  winner: z.enum(["A", "B"]),
});

const openrouter = createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });

async function compare(request: string, before: string, a: string, b: string) {
  const { text } = await generateText({
    model: openrouter(judge, { reasoning: { effort: "low" }, extraBody: { response_format: { type: "json_object" } } }),
    instructions: rules,
    prompt: `# The song before\n${before}\n\n# The request\n${request}\n\n# Version A\n${a}\n\n# Version B\n${b}`,
    maxOutputTokens: 8000,
  });
  return verdictSchema.parse(JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? "null"));
}

const songIn = (model: string, file: string): Song => JSON.parse(readFileSync(`${folderOf(model)}/${file}`, "utf8")).song;

const files = readdirSync(folderOf(one)).filter((file) => readdirSync(folderOf(other)).includes(file));
const pairs = requests
  .filter((request) => request.set === set)
  .flatMap((request) =>
    files.filter((file) => file.replace(/-\d+\.json$/, "") === request.id).map((file) => ({ request, file })),
  );

// A judge can prefer the version that it reads first, so it reads every pair in both orders.
const duels = pairs.flatMap((pair) => [false, true].map((swapped) => ({ ...pair, swapped })));
const results: { won: boolean; own: number; others: number }[] = [];

await inParallel(duels, async ({ request, file, swapped }) => {
  const before = starts[request.start];
  const versions = [one, other].map((model) => score(songIn(model, file), before));
  const [a, b] = swapped ? versions.toReversed() : versions;
  const verdict = await compare(request.request, score(before), a, b);
  const scores = [verdict.score_a, verdict.score_b];
  const [own, others] = swapped ? scores.toReversed() : scores;
  const won = verdict.winner === (swapped ? "B" : "A");
  results.push({ won, own, others });
  console.log(`${file} ${won ? "won" : "lost"} ${own} : ${others}  ${swapped ? verdict.b : verdict.a}`);
});

const mean = (values: number[]) => (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2);
console.log(
  `${one} won ${results.filter(({ won }) => won).length} of ${results.length} against ${other}, ` +
    `mean scores ${mean(results.map(({ own }) => own))} : ${mean(results.map(({ others }) => others))}`,
);
