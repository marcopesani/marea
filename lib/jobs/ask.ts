import "server-only";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateText, type ModelMessage } from "ai";
import type { Model } from "./models";

const TIME_LIMIT_MS = 90_000;

type Question = {
  model: string;
  effort: Model["effort"];
  instructions: string;
  content: Extract<ModelMessage, { role: "user" }>["content"];
  maxOutputTokens: number;
  /** Which providers may answer. OpenRouter chooses when it is left out. */
  provider?: { order: string[]; allow_fallbacks: boolean };
};

export type Reply = { text: string; outputTokens: number; reasoningTokens: number; dollars: number };

/** One question to one model, with an answer in JSON. */
export async function ask({ model, effort, instructions, content, maxOutputTokens, provider }: Question): Promise<Reply> {
  const openrouter = createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });
  const { text, usage, providerMetadata } = await generateText({
    model: openrouter(model, {
      reasoning: { effort },
      usage: { include: true },
      extraBody: { response_format: { type: "json_object" }, ...(provider && { provider }) },
    }),
    instructions,
    messages: [{ role: "user", content }],
    maxOutputTokens,
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(TIME_LIMIT_MS),
  });
  const cost = providerMetadata?.openrouter as { usage?: { cost?: number } } | undefined;
  return {
    text,
    outputTokens: usage.outputTokens ?? 0,
    reasoningTokens: usage.outputTokenDetails.reasoningTokens ?? 0,
    dollars: cost?.usage?.cost ?? 0,
  };
}
