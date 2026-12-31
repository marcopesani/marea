"use client";

import { useState } from "react";
import type { CheckResult } from "@/lib/disco/suite";

export function Checks() {
  const [results, setResults] = useState<CheckResult[]>([]);
  const [total, setTotal] = useState(0);
  const running = results.length < total;

  async function run() {
    const { CHECKS, runCheck } = await import("@/lib/disco/suite");
    setResults([]);
    setTotal(CHECKS.length);
    for (const check of CHECKS) {
      const result = await runCheck(check);
      setResults((before) => [...before, result]);
    }
  }

  return (
    <section className="flex flex-col gap-4" id="checks">
      <h2 className="text-2xl font-bold">Verification suite</h2>
      <p className="max-w-2xl">
        The checks play this same studio into memory, faster than real time, and then measure the audio samples. You will
        not hear them.
      </p>
      <button className="self-start rounded-md bg-[#f3efe4] px-4 py-2 font-semibold text-[#1c1713] disabled:opacity-60" disabled={running} onClick={run}>
        {running ? `Running check ${results.length + 1} of ${total}…` : "Run verification suite"}
      </button>
      {!running && total > 0 && (
        <p role="status" className="text-lg font-semibold">
          {results.filter(({ pass }) => pass).length} of {total} checks passed
        </p>
      )}
      <ol className="flex flex-col">
        {results.map(({ name, pass, facts }) => (
          <li key={name} className="border-t border-[#3a322b] py-3">
            <p className="font-semibold">
              <span className={pass ? "text-[#2fc48d]" : "text-[#ff8f6e]"}>{pass ? "Passed" : "Failed"}</span> {name}
            </p>
            <ul className="mt-1 text-sm text-[#d5c9ba]">
              {facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
