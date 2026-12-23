import { z } from "zod";

const text = (length: number) => z.string().catch("").transform((value) => value.slice(0, length));

const answerSchema = z.object({
  heard: text(300),
  direction: text(1000),
  operations: z.array(z.unknown()),
  say: text(300),
});
export type Answer = z.infer<typeof answerSchema>;

/**
 * Some models put the JSON inside a code block or a sentence, or send only the list of operations.
 * Returns null if there is no valid answer.
 */
export function readAnswer(text: string): Answer | null {
  const [json = ""] = text.match(/[{[][\s\S]*[}\]]/) ?? [];
  try {
    const answer: unknown = JSON.parse(json);
    return answerSchema.parse(Array.isArray(answer) ? { operations: answer } : answer);
  } catch {
    return null;
  }
}
