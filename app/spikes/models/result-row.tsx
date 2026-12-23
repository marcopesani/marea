import type { Written } from "@/lib/jobs/write";
import type { Version } from "./round";

type Props = {
  name: string;
  result?: Written | "failed";
  version: Version | null;
  /** Milliseconds of the slowest answer. It fills the whole bar. */
  slowest: number;
  hidden: boolean;
  chosen: boolean;
  favourite: boolean;
  onChoose: () => void;
  onFavourite: () => void;
};

function statusOf({ result, version }: Props) {
  if (!result) return "Waiting for the answer…";
  if (result === "failed") return "No answer";
  if (!result.answer) return "The answer was empty or not valid";
  if (version) return version.say || "The model sent changes without a message";
  return "No change in the answer could be used";
}

function Numbers({ result, version, slowest }: { result: Written; version: Version | null; slowest: number }) {
  const total = result.answer?.operations.length ?? 0;
  const good = version ? total - version.refused.length : 0;
  return (
    <>
      <span className="flex items-center gap-3">
        <span className="h-2 flex-1 rounded-full bg-white/10">
          <span
            className="block h-full rounded-full bg-[#ffb454]"
            style={{ width: `${(result.milliseconds / slowest) * 100}%` }}
          />
        </span>
        <span className="w-14 text-right tabular-nums">{(result.milliseconds / 1000).toFixed(1)} s</span>
      </span>
      <span className="text-right text-sm tabular-nums text-white/70">
        {good} of {total} changes used, {result.outputTokens} tokens, ${result.dollars.toFixed(4)}
      </span>
    </>
  );
}

export function ResultRow(props: Props) {
  const { name, result, version, slowest, hidden, chosen, favourite, onChoose, onFavourite } = props;
  return (
    <li className="flex items-stretch border-t border-white/10">
      <button
        aria-pressed={chosen}
        disabled={!version}
        className="flex min-w-0 flex-1 flex-col gap-1 rounded-lg px-4 py-3 text-left enabled:hover:bg-white/5 disabled:opacity-50 aria-pressed:bg-white/10"
        onClick={onChoose}
      >
        <span className="grid w-full items-center gap-x-6 gap-y-1 md:grid-cols-[13rem_1fr_22rem]">
          <span className="font-semibold">{name}</span>
          {result && result !== "failed" && !hidden && <Numbers result={result} version={version} slowest={slowest} />}
        </span>
        <span className="text-white/80">{statusOf(props)}</span>
      </button>
      <button
        aria-pressed={favourite}
        aria-label={`Favourite: ${name}`}
        disabled={!version}
        className="px-4 text-2xl text-white/40 enabled:hover:text-white disabled:invisible aria-pressed:text-[#ffb454]"
        onClick={onFavourite}
      >
        {favourite ? "★" : "☆"}
      </button>
    </li>
  );
}
