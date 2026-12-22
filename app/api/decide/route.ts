import { CONTEXT, questions } from "@/lib/decision";
import { isOurWav, MAX_WAV_BYTES } from "@/lib/wav";

const MODEL = "google/gemini-decision-2";

export const maxDuration = 15;

// This endpoint is public and each call costs money, so it accepts only one
// short clip and the questions are fixed.
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > MAX_WAV_BYTES) {
    return new Response("The clip is too long", { status: 413 });
  }
  const clip = await request.arrayBuffer();
  if (!isOurWav(clip)) {
    return new Response("Send a short 16 kHz mono WAV clip", { status: 400 });
  }

  // Called directly: the types of the installed AI SDK and OpenRouter provider
  // do not match for decision models yet.
  const response = await fetch("https://openrouter.ai/api/v1/decisions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      state: [
        CONTEXT,
        {
          type: "input_audio",
          input_audio: { data: Buffer.from(clip).toString("base64"), format: "wav" },
        },
      ],
      questions,
    }),
    signal: request.signal,
  });
  if (!response.ok) {
    console.error(response.status, await response.text());
    return new Response("The model did not answer", { status: 502 });
  }

  const { answers } = await response.json();
  return Response.json(answers);
}
