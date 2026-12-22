import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { createTextStreamResponse, streamText, toTextStream } from "ai";
import { catalog } from "@/lib/catalog";

// Any model from https://openrouter.ai/models works here.
const MODEL = "deepseek/deepseek-v4.1-flash";

const PROMPT =
  "Say hello world for Marea, a music game about the sea and the voice. " +
  "Use one main card with two or three smaller cards inside. " +
  "Greet in a different language in each small card, and pick surprising languages and colors.";

export const maxDuration = 30;

// This endpoint is public and each call costs money, so it never reads the
// request body: the prompt is fixed and the output is short.
export async function POST(request: Request) {
  const openrouter = createOpenRouter({
    apiKey: process.env.OPENROUTER_API_KEY,
  });

  const result = streamText({
    model: openrouter(MODEL, { reasoning: { effort: "none" } }),
    instructions: catalog.prompt(),
    prompt: PROMPT,
    maxOutputTokens: 800,
    abortSignal: request.signal,
    onError: ({ error }) => console.error(error),
  });

  return createTextStreamResponse({
    stream: toTextStream({ stream: result.stream }),
  });
}
