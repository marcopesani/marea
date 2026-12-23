import "server-only";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateText } from "ai";
import { catalogue } from "@/lib/catalogue";
import { type Refused, songRules } from "@/lib/core/rules";
import type { Song } from "@/lib/core/song";
import { compile } from "@/lib/music/compile";
import { heardIn } from "@/lib/music/ear";
import { school } from "@/lib/music/school";
import { viewOf } from "@/lib/music/view";
import { type Answer, readAnswer } from "./answer";
import type { Model } from "./models";
import { writePrompt } from "./prompt";

const TIME_LIMIT_MS = 90_000;
const MAX_OUTPUT_TOKENS = 12_000;
/** Lines of notes are short. A longer answer is the model repeating itself without end. */
const MAX_TAUGHT_TOKENS = 5_000;
/** The taught model was tested on these fast providers. The others are only a reserve. */
const FAST = { order: ["coreweave/fp8", "parasail/fp8", "fireworks", "krea/fp8"], allow_fallbacks: true };

const rules = songRules(catalogue);

export type Written = {
  answer: Answer | null;
  /** The finished song of a taught model. For the others, the operations of the answer make the song. */
  made?: { song: Song; refused: Refused[] };
  milliseconds: number;
  outputTokens: number;
  reasoningTokens: number;
  dollars: number;
};

/** One model changes the song. The request is a text, or a WAV clip of a voice. */
export async function write(model: Model, song: Song, request: string | ArrayBuffer): Promise<Written> {
  const openrouter = createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });
  const start = performance.now();
  // Only a taught model reads chord symbols. The others get the same song as before without them.
  const seen = JSON.stringify(model.taught ? viewOf(song) : { ...song, harmony: undefined });
  const heard = model.taught && heardIn(song);
  const { text, usage, providerMetadata } = await generateText({
    model: openrouter(model.taught ?? model.id, {
      reasoning: { effort: model.effort },
      usage: { include: true },
      extraBody: { response_format: { type: "json_object" }, ...(model.taught && { provider: FAST }) },
    }),
    instructions: writePrompt(catalogue, model.taught ? school : undefined),
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `The song that plays now:\n${seen}${heard ? `\n\nWhat you hear:\n${heard}` : ""}\n\nThe request:`,
          },
          typeof request === "string"
            ? { type: "text", text: request }
            : { type: "file", data: new Uint8Array(request), mediaType: "audio/wav" },
        ],
      },
    ],
    maxOutputTokens: model.taught ? MAX_TAUGHT_TOKENS : MAX_OUTPUT_TOKENS,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(TIME_LIMIT_MS),
  });
  const cost = providerMetadata?.openrouter as { usage?: { cost?: number } } | undefined;
  const answer = readAnswer(text);
  if (!answer) console.warn(model.id, "gave no valid answer:", text);
  const made = model.taught && answer ? compile(song, answer.operations, rules.apply) : undefined;
  return {
    answer,
    ...(made && { made: { song: made.song, refused: made.refused } }),
    milliseconds: Math.round(performance.now() - start),
    outputTokens: usage.outputTokens ?? 0,
    reasoningTokens: usage.outputTokenDetails.reasoningTokens ?? 0,
    dollars: cost?.usage?.cost ?? 0,
  };
}
