import { readFileSync, writeFileSync } from "node:fs";
import { type Taught, take } from "@/lib/jobs/taught";
import { inParallel } from "./files";
import wanted from "./pages.json";
import { starts } from "./starts";

/** The master who writes the pages. It gets the same lessons and the same notation as the taught model. */
const teacher: Taught = {
  id: "teacher", name: "The teacher", hears: false, effort: "low", taught: "anthropic/claude-opus-5.6",
};
const BOOK = "lib/music/songbook.json";
const before: Record<string, string> = {
  empty: "nothing",
  small: "the small song: drums, bass, keys",
  waltz: "a waltz: bass, organ, tune",
  hummed: "a voice alone",
};

type Page = { id: string; request: string; before: string; direction: string; operations: unknown[] };
const book: Page[] = JSON.parse(readFileSync(BOOK, "utf8"));
/** The pages teach music. The scene would only make them longer. */
const isScene = (start: string, operation: unknown) => {
  const [first] = String((operation as { at?: string }).at).split("/");
  return ["scene", "moods", ...starts[start].scene.map(({ id }) => id)].includes(first);
};

// Writes the pages that the book does not have yet.
await inParallel(wanted.filter(({ id }) => !book.some((page) => page.id === id)), async ({ id, start, request }) => {
  const { answer, made, spent } = await take(teacher, starts[start], request, "");
  if (!answer || !made || made.refused.length) return console.log(`${id}: no clean answer, $${spent.dollars.toFixed(3)}`);
  const operations = answer.operations.filter((operation) => !isScene(start, operation));
  book.push({ id, request, before: before[start], direction: answer.direction, operations });
  // One page on each line, so that a change is easy to review.
  writeFileSync(BOOK, `[\n${book.map((page) => JSON.stringify(page)).join(",\n")}\n]\n`);
  console.log(`${id}: written, $${spent.dollars.toFixed(3)}`);
});
