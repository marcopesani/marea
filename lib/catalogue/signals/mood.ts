import type { SignalEntry } from "../types";

export const mood: SignalEntry = {
  id: "mood",
  description: "Follows a mood value of the song. The same mood can move music and scene together",
  params: { name: { ref: "mood" } },
  at: ({ name }, { mood }) => mood(String(name)),
};
