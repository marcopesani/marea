"use client";

import { JSONUIProvider, Renderer, useUIStream } from "@json-render/react";
import { registry } from "@/lib/registry";

export default function Home() {
  const { spec, isStreaming, error, send } = useUIStream({
    api: "/api/generate",
  });
  // Model errors end the stream early, so they arrive as a spec with no root.
  const failed = !isStreaming && (error || spec?.root === "");

  return (
    <main className="mx-auto flex max-w-xl flex-col items-start gap-6 p-8">
      <h1 className="text-3xl font-bold">Marea</h1>
      <button
        className="rounded-full bg-black px-5 py-2 text-white disabled:opacity-50"
        disabled={isStreaming}
        onClick={() => send("")}
      >
        {isStreaming ? "Generating…" : "Generate a hello world"}
      </button>
      {failed && <p role="alert">Something went wrong. Please try again.</p>}
      <JSONUIProvider registry={registry}>
        <Renderer spec={spec} registry={registry} loading={isStreaming} />
      </JSONUIProvider>
    </main>
  );
}
