import type { Metadata } from "next";
import { DiscoStudio } from "./disco-studio";

export const metadata: Metadata = {
  title: "Disco studio | Marea",
  description: "Change a disco track with your voice while it plays.",
};

export default function DiscoPage() {
  return <DiscoStudio />;
}
