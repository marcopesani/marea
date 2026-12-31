import type { LogEntry } from "@/lib/disco/studio";

const ms = (value: number | null) => (value === null ? "…" : Math.round(value).toLocaleString("en"));
const HEADINGS = ["promptStartMs", "processingMs", "quantizationWaitMs", "audioApplyMs"] as const;

export function EventLog({ log }: { log: LogEntry[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[46rem] text-left text-sm">
        <thead className="text-[#b9ab9a]">
          <tr>
            <th className="py-2 pr-4 font-normal">Prompt</th>
            {HEADINGS.map((heading) => (
              <th key={heading} className="py-2 pr-4 text-right font-normal">
                {heading}
              </th>
            ))}
            <th className="py-2 font-normal">Result</th>
          </tr>
        </thead>
        <tbody>
          {log.toReversed().map((entry) => (
            <tr key={entry.id} className="border-t border-[#3a322b] align-top">
              <td className="py-2 pr-4">
                {entry.text} <span className="text-[#b9ab9a]">({entry.source})</span>
              </td>
              {HEADINGS.map((heading) => (
                <td key={heading} className="py-2 pr-4 text-right tabular-nums">
                  {ms(entry[heading])}
                </td>
              ))}
              <td className="py-2">
                {entry.status}
                {entry.status === "applied" && `: ${entry.changedTracks.join(", ") || "no change in the sound"}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {log.length === 0 && <p className="border-t border-[#3a322b] py-3">Your prompts will be listed here with their times.</p>}
    </div>
  );
}
