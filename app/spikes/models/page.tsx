import type { Metadata } from "next";
import { models } from "@/lib/jobs/models";
import { Compare } from "./compare";

export const metadata: Metadata = {
  title: "One request, many models | Marea",
  description: "Hear how different language models change the same song, and how long each one takes.",
};

export default function Models() {
  return <Compare models={models} live={process.env.VERCEL_ENV !== "production"} />;
}
