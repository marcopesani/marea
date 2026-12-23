"use client";

import { useMemo, useRef, useState } from "react";
import type { Song } from "@/lib/core/song";
import type { Model } from "@/lib/jobs/models";
import { recordClip } from "@/lib/recorder";
import { useFavourites } from "./favourites";
import { usePlayer } from "./player";
import { recorded } from "./recorded";
import { ResultRow } from "./result-row";
import { askModel, type Round, type Version, versionOf } from "./round";
import { startSongs } from "./songs";

const START = "start";

/** A recording goes only to the models that can hear. */
const askedModels = (models: readonly Model[], spoken: boolean) =>
  models.filter(({ hears }) => hears || !spoken);

/** The same mixed order for one round, so hidden models do not move while people listen. */
function mixed(models: readonly Model[], seed: string) {
  const place = (id: string) =>
    [...(id + seed)].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 7) >>> 0;
  return models.toSorted((a, b) => place(a.id) - place(b.id));
}

export function Compare({ models, live }: { models: readonly Model[]; live: boolean }) {
  const [round, setRound] = useState<Round>({ id: "", request: "", spoken: false, start: startSongs.small, results: {} });
  const [chosen, setChosen] = useState(START);
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState<string>();
  const [stopRecording, setStopRecording] = useState<() => void>();
  const asked = useRef("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const favourites = useFavourites();

  const versions = useMemo(
    () => new Map<string, Version | null>(models.map(({ id }) => [id, versionOf(round.start, round.results[id])])),
    [models, round],
  );
  const song = versions.get(chosen)?.song ?? round.start;
  const player = usePlayer(song, canvas);

  const answered = Object.values(round.results).filter((one) => one !== "failed").length;
  const slowest = Math.max(1, ...Object.values(round.results).map((one) => (one === "failed" ? 0 : one.milliseconds)));
  const timeOf = ({ id }: Model) => {
    const result = round.results[id];
    return !result || result === "failed" ? Infinity : result.milliseconds;
  };
  const shown = askedModels(models, round.spoken);
  const order = hidden ? mixed(shown, round.id) : shown.toSorted((a, b) => timeOf(a) - timeOf(b));
  const nameOf = (id: string) => {
    const index = order.findIndex((model) => model.id === id);
    return hidden ? `Version ${index + 1}` : order[index].name;
  };

  function begin(next: Round) {
    asked.current = next.id;
    setError(undefined);
    setChosen(START);
    setRound(next);
  }

  async function open({ id, request, ...rest }: (typeof recorded)[number]) {
    const start = "start" in rest ? startSongs[rest.start] : startSongs.small;
    begin({ id, request, spoken: false, start, results: {} });
    const response = await fetch(`/spikes/models/${id}.json`);
    const results = await response.json();
    if (asked.current === id) setRound({ id, request, spoken: false, start, results });
  }

  function send(request: string | ArrayBuffer, start: Song) {
    const id = crypto.randomUUID();
    const spoken = typeof request !== "string";
    begin({ id, request: spoken ? "Your recording" : request, spoken, start, results: {} });
    for (const model of askedModels(models, spoken)) {
      askModel(model.id, start, request)
        .catch(() => "failed" as const)
        .then((result) =>
          setRound((now) => (now.id === id ? { ...now, results: { ...now.results, [model.id]: result } } : now)),
        );
    }
  }

  async function record() {
    try {
      const clip = await recordClip();
      player.duck(true);
      setStopRecording(() => clip.stop);
      await clip.ended;
      setStopRecording(undefined);
      player.duck(false);
      send(await clip.wav, song);
    } catch {
      setError("The microphone is not available. Please allow it and try again.");
    }
  }

  return (
    <main className="min-h-screen bg-[#15101c] text-[#f4e9dc]">
      <section className="sticky top-0 z-10">
        <canvas ref={canvas} width={1600} height={600} aria-hidden className="h-[32vh] w-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent">
          <div className="mx-auto flex max-w-5xl items-end gap-5 px-6 pt-16 pb-5">
            <button
              className="shrink-0 rounded-full bg-[#ffb454] px-7 py-3 font-semibold text-[#15101c] hover:bg-[#ffc67d]"
              onClick={player.toggle}
            >
              {player.playing ? "Pause" : "Play"}
            </button>
            <div className="min-w-0">
              <p className="font-semibold">{chosen === START ? "Before the change" : nameOf(chosen)}</p>
              <p className="line-clamp-2 text-sm text-white/80">{song.direction}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold">One request, many models</h1>
          <p className="max-w-2xl text-white/70">
            Every model gets the same song, the same rules and the same request. Press Play, choose a
            request, then click a model to hear its version from the next bar.
          </p>
        </header>

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {recorded.map((one) => (
              <button
                key={one.id}
                aria-pressed={round.id === one.id}
                className="rounded-full border border-white/25 px-4 py-2 text-sm hover:border-[#ffb454] aria-pressed:border-[#ffb454] aria-pressed:bg-[#ffb454] aria-pressed:text-[#15101c]"
                onClick={() => open(one)}
              >
                {one.request}
              </button>
            ))}
          </div>
          {live ? (
            <form
              className="flex flex-wrap gap-2"
              action={(form) => {
                const text = String(form.get("request")).trim();
                if (text) send(text, song);
              }}
            >
              <input
                name="request"
                maxLength={300}
                aria-label="Your request"
                placeholder="Or ask for anything. It changes the song that plays now"
                className="min-w-0 flex-1 rounded-full border border-white/25 bg-white/5 px-5 py-2 placeholder:text-white/50"
              />
              <button className="rounded-full bg-[#f4e9dc] px-5 py-2 font-semibold text-[#15101c]">Send to all</button>
              <button
                type="button"
                className="rounded-full border border-white/40 px-5 py-2 font-semibold"
                onClick={stopRecording ?? record}
              >
                {stopRecording ? "Stop and send" : "Speak"}
              </button>
              <button
                type="button"
                className="px-3 py-2 text-sm text-white/70 underline underline-offset-4"
                onClick={() => begin({ id: "empty", request: "", spoken: false, start: startSongs.empty, results: {} })}
              >
                Start from silence
              </button>
            </form>
          ) : (
            <p className="text-sm text-white/70">
              These answers were recorded once. New requests are off on the public site, because each one costs money.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
        </section>

        {round.request && (
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-xl font-semibold">“{round.request}”</h2>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={hidden} onChange={(event) => setHidden(event.target.checked)} />
                Hide the names and numbers
              </label>
            </div>
            <ul className="flex flex-col">
              <li>
                <button
                  aria-pressed={chosen === START}
                  className="w-full rounded-lg px-4 py-3 text-left font-semibold hover:bg-white/5 aria-pressed:bg-white/10"
                  onClick={() => setChosen(START)}
                >
                  Before the change
                </button>
              </li>
              {order.map((model) => (
                <ResultRow
                  key={model.id}
                  name={nameOf(model.id)}
                  result={round.results[model.id]}
                  version={versions.get(model.id) ?? null}
                  slowest={slowest}
                  hidden={hidden}
                  chosen={chosen === model.id}
                  favourite={favourites.has(round.id, model.id)}
                  onChoose={() => setChosen(model.id)}
                  onFavourite={() => favourites.toggle(round.id, model.id)}
                />
              ))}
            </ul>
            <p className="text-sm text-white/60">
              {answered} of {shown.length} models have answered. Late notes since you pressed Play: {player.lateNotes}.
            </p>
          </section>
        )}

        {!hidden && favourites.totals.length > 0 && (
          <section>
            <h2 className="text-xl font-semibold">Your favourites</h2>
            <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
              {favourites.totals.map(([id, count]) => (
                <li key={id}>
                  {models.find((model) => model.id === id)?.name}: {count}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
