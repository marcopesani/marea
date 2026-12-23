import "server-only";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateText } from "ai";
import { catalogue } from "@/lib/catalogue";
import type { Song } from "@/lib/core/song";
import { type Answer, readAnswer } from "./answer";
import type { Model } from "./models";
import { writePrompt } from "./prompt";

const TIME_LIMIT_MS = 90_000;
const MAX_OUTPUT_TOKENS = 12_000;

export type Written = {
  answer: Answer | null;
  milliseconds: number;
  outputTokens: number;
  reasoningTokens: number;
  dollars: number;
};

/** One model changes the song. The request is a text, or a WAV clip of a voice. */
export async function write(model: Model, song: Song, request: string | ArrayBuffer): Promise<Written> {
  const openrouter = createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });
  const start = performance.now();
  const { text, usage, providerMetadata } = await generateText({
    model: openrouter(model.id, {
      reasoning: { effort: model.effort },
      usage: { include: true },
      extraBody: { response_format: { type: "json_object" } },
    }),
    instructions: writePrompt(catalogue),
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: `The song that plays now:\n${JSON.stringify(song)}\n\nThe request:` },
          typeof request === "string"
            ? { type: "text", text: request }
            : { type: "file", data: new Uint8Array(request), mediaType: "audio/wav" },
        ],
      },
    ],
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(TIME_LIMIT_MS),
  });
  const cost = providerMetadata?.openrouter as { usage?: { cost?: number } } | undefined;
  const answer = readAnswer(text);
  if (!answer) console.warn(model.id, "gave no valid answer:", text);
  return {
    answer,
    milliseconds: Math.round(performance.now() - start),
    outputTokens: usage.outputTokens ?? 0,
    reasoningTokens: usage.outputTokenDetails.reasoningTokens ?? 0,
    dollars: cost?.usage?.cost ?? 0,
  };
}
