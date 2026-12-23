import type { Refused } from "@/lib/core/rules";
import type { Song } from "@/lib/core/song";
import type { Written } from "@/lib/jobs/write";
import { rules } from "./songs";

/** One request, sent to many models with the same start song. */
export type Round = {
  id: string;
  request: string;
  spoken: boolean;
  start: Song;
  /** By model id. A model that is missing has not answered yet. */
  results: Record<string, Written | "failed">;
};

export type Version = { song: Song; refused: Refused[]; say: string };

/** The song that the answer makes. Null if the model gave no usable answer. */
export function versionOf(start: Song, result?: Written | "failed"): Version | null {
  if (!result || result === "failed" || !result.answer) return null;
  const { operations, direction, say } = result.answer;
  // The other models do not know the chord symbols, so the old ones may be wrong after their change.
  const { song, refused } = result.made ?? rules.apply({ ...start, harmony: "" }, operations);
  if (refused.length === operations.length) return null;
  return { song: { ...song, direction }, refused, say };
}

export async function askModel(model: string, start: Song, request: string | ArrayBuffer) {
  const form = new FormData();
  form.set("model", model);
  form.set("song", JSON.stringify(start));
  form.set("request", typeof request === "string" ? request : new Blob([request]));
  const response = await fetch("/api/jobs/write", { method: "POST", body: form });
  if (!response.ok) return "failed";
  return (await response.json()) as Written;
}
