import "server-only";
import { catalogue } from "@/lib/catalogue";
import type { Refused } from "@/lib/core/rules";
import type { Song } from "@/lib/core/song";
import { type Answer, readAnswer } from "./answer";
import { ask, type Reply } from "./ask";
import type { Model } from "./models";
import { writePrompt } from "./prompt";
import { writeTaught } from "./taught";

const MAX_OUTPUT_TOKENS = 12_000;

export type Written = Omit<Reply, "text"> & {
  answer: Answer | null;
  /** The finished song of a taught model. For the others, the operations of the answer make the song. */
  made?: { song: Song; refused: Refused[] };
  milliseconds: number;
};

/** One model changes the song. The request is a text, or a WAV clip of a voice. */
export async function write(model: Model, song: Song, request: string | ArrayBuffer): Promise<Written> {
  const start = performance.now();
  const { taught } = model;
  const written = taught ? await writeTaught({ ...model, taught }, song, request) : await writePlain(model, song, request);
  return { ...written, milliseconds: Math.round(performance.now() - start) };
}

async function writePlain(model: Model, song: Song, request: string | ArrayBuffer) {
  const { text, ...spent } = await ask({
    model: model.id,
    effort: model.effort,
    instructions: writePrompt(catalogue),
    // Only a taught model reads chord symbols. The others get the same song as before without them.
    content: [
      { type: "text", text: `The song that plays now:\n${JSON.stringify({ ...song, harmony: undefined })}\n\nThe request:` },
      typeof request === "string"
        ? { type: "text", text: request }
        : { type: "file", data: new Uint8Array(request), mediaType: "audio/wav" },
    ],
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  });
  const answer = readAnswer(text);
  if (!answer) console.warn(model.id, "gave no valid answer:", text);
  return { ...spent, answer };
}
