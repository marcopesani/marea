"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import type { SungNote } from "@/lib/disco/commands";
import { logJson, timelineJson } from "@/lib/disco/export";
import { DISCO_SONG, type Layer, LAYERS, PERCUSSION, scoreOf, STEPS_PER_BAR } from "@/lib/disco/song";
import type { LogEntry, Request } from "@/lib/disco/studio";
import { Checks } from "./checks";
import { type ClockMoment, ClockView } from "./clock-view";
import { EventLog } from "./event-log";
import { Floor } from "./floor";
import { type Live, startLive } from "./live";
import { listen } from "./microphone";
import { BURST, DEMO, EXAMPLES, PHRASES } from "./prompts";

const FIRST_VIEW = {
  song: DISCO_SONG,
  score: scoreOf(DISCO_SONG, { chords: 0, leadMelody: 0 }),
  log: [] as LogEntry[],
  lateNotes: 0,
};
const VIEW_MS = 100;
const DELAYS = [0, 300, 1500];

const LAYER_WORDS: Record<Layer, string> = { harmony: "chords", bass: "bass", percussion: "percussion", lead: "lead" };
const chip = "rounded-md border border-[#5a4e43] px-3 py-1.5 text-left text-sm hover:border-[#f3efe4]";

function isSungNote(note: unknown): note is SungNote {
  const { pitch, startMs, durationMs } = (note ?? {}) as SungNote;
  return [pitch, startMs, durationMs].every(Number.isFinite) && pitch >= 21 && pitch <= 108 && startMs >= 0 && durationMs > 0;
}

function download(name: string, json: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function DiscoStudio() {
  const live = useRef<Live>(null);
  const stopListening = useRef<() => void>(undefined);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const parserDelay = useRef(0);

  const [view, setView] = useState(FIRST_VIEW);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(-1);
  const [text, setText] = useState("");
  const [microphone, setMicrophone] = useState<"off" | "starting" | "on">("off");
  const [hearing, setHearing] = useState("");
  const [problem, setProblem] = useState<string>();
  const [melody, setMelody] = useState(JSON.stringify(PHRASES[0].notes));
  const [moment, setMoment] = useState<ClockMoment>();
  const [showClock, setShowClock] = useState(false);

  // Next.js hides a page that someone leaves and does not remove it, so the music must stop here.
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      stopListening.current?.();
      live.current?.close();
      live.current = null;
      setPlaying(false);
      setStep(-1);
      setView(FIRST_VIEW);
    },
    [],
  );

  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function draw() {
      setStep(live.current?.studio.currentStep() ?? -1);
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => {
    if (!showClock) return;
    const timer = setInterval(() => {
      const studio = live.current?.studio;
      if (studio) setMoment({ nowMs: studio.now(), log: [...studio.log], events: studio.timeline() });
    }, VIEW_MS);
    return () => clearInterval(timer);
  }, [showClock]);

  function play() {
    if (!live.current) {
      const started = startLive(DISCO_SONG, () => parserDelay.current);
      const { studio } = started;
      studio.onChange = () =>
        setView({
          song: studio.song,
          score: studio.score,
          log: studio.log.map((entry) => ({ ...entry })),
          lateNotes: studio.lateNotes,
        });
      live.current = started;
    }
    void live.current.resume();
    setPlaying(true);
    return live.current.studio;
  }

  function pause() {
    timers.current.forEach(clearTimeout);
    stopListening.current?.();
    void live.current?.pause();
    setPlaying(false);
  }

  /** Every prompt goes through here. The first one also starts the music. */
  const send = (request: Request) => void play().send(request);

  function sendTyped(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    send({ source: "typed", text: text.trim() });
    setText("");
  }

  function sendMelody() {
    try {
      const notes: unknown = JSON.parse(melody);
      if (!Array.isArray(notes) || notes.length === 0 || !notes.every(isSungNote)) throw new Error();
      setProblem(undefined);
      send({ source: "melody", text: `Sung melody, ${notes.length} notes`, notes });
    } catch {
      setProblem("The melody needs a list of notes with pitch (21 to 108), startMs and durationMs.");
    }
  }

  function runScript(script: typeof DEMO) {
    timers.current.forEach(clearTimeout);
    play();
    timers.current = script.map(({ atMs, ...request }) =>
      setTimeout(() => send({ source: "button", ...request }), atMs),
    );
  }

  async function toggleMicrophone() {
    if (microphone === "on") return stopListening.current?.();
    setProblem(undefined);
    setMicrophone("starting");
    const studio = play();
    const { context, silence } = live.current!;
    const stop = await listen({
      context,
      onSpeaking: silence,
      now: () => studio.now(),
      onHearing: setHearing,
      onPrompt: (prompt, promptStartMs) => send({ source: "voice", text: prompt, promptStartMs }),
      onStop(reason) {
        setMicrophone("off");
        setHearing("");
        setProblem(reason);
      },
    });
    if (!stop) return;
    // The page was closed while the browser asked for the microphone.
    if (!live.current) return stop();
    stopListening.current = stop;
    setMicrophone("on");
  }

  function save(name: string, write: typeof logJson) {
    if (!live.current) return;
    const { studio, outputLatencyMs } = live.current;
    const session = {
      bpm: studio.song.bpm,
      outputLatencyMs: outputLatencyMs(),
      log: studio.log,
      timeline: studio.timeline(),
    };
    download(name, write(session));
  }

  const { song, score, log, lateNotes } = view;
  const { origin } = score.harmony;
  const bar = Math.floor(Math.max(0, step) / STEPS_PER_BAR);
  const chordNow = playing ? (((bar - origin / STEPS_PER_BAR) % song.chords.length) + song.chords.length) % song.chords.length : -1;

  return (
    <main className="min-h-screen bg-[#1c1713] text-[#f3efe4] [color-scheme:dark]">
      <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-8 sm:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Disco studio</h1>
            <p className="mt-2 max-w-xl text-[#d5c9ba]">
              Say what you want while the music plays. Each change lands on the next beat or bar.
            </p>
          </div>
          <p className="tabular-nums sm:text-right" aria-label="Tempo and position">
            {song.bpm} BPM, {song.style}
            <br />
            bar {bar + 1}, beat {Math.floor((Math.max(0, step) % STEPS_PER_BAR) / 4) + 1}
          </p>
        </header>

        <section aria-label="Commands" className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            <button className="rounded-md bg-[#f3efe4] px-6 py-3 font-bold text-[#1c1713]" onClick={playing ? pause : play}>
              {playing ? "Pause" : "Play"}
            </button>
            <button
              className={`rounded-md px-6 py-3 font-bold text-[#1c1713] ${microphone === "on" ? "bg-[#ff4f9a]" : "bg-[#ffc933]"}`}
              aria-pressed={microphone === "on"}
              disabled={microphone === "starting"}
              onClick={toggleMicrophone}
            >
              {{ off: "Speak", starting: "Opening the microphone…", on: "Listening. Press to stop" }[microphone]}
            </button>
            <form className="flex min-w-64 flex-1 gap-2" onSubmit={sendTyped}>
              <input
                aria-label="Type a command"
                className="min-w-0 flex-1 rounded-md border border-[#5a4e43] bg-[#2a241f] px-4 py-3 placeholder:text-[#b9ab9a]"
                placeholder="Or type: bring in a tambourine"
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
              <button className="rounded-md border border-[#f3efe4] px-5 font-bold">Send</button>
            </form>
          </div>
          {microphone === "on" && <p aria-live="polite">{hearing || "Say a command. The music is silent while you speak."}</p>}
          {problem && (
            <p role="alert" className="text-[#ffb09c]">
              {problem}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <button key={example} className={chip} onClick={() => send({ source: "button", text: example })}>
                {example}
              </button>
            ))}
          </div>
        </section>

        <section aria-label="Song" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <ol className="flex flex-wrap gap-2" aria-label="Chords, one for each bar">
              {song.chords.map((chord, i) => (
                <li
                  key={i}
                  className={`rounded-md px-3 py-1 text-lg font-bold ${i === chordNow ? "bg-[#38b6e8] text-[#1c1713]" : "bg-[#2a241f]"}`}
                >
                  {chord}
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Layers">
              {LAYERS.map((layer) => {
                const isOn =
                  song.activeLayers[layer] &&
                  (layer !== "percussion" || PERCUSSION.some((name) => song.instruments.percussion[name]));
                return (
                  <button
                    key={layer}
                    aria-pressed={isOn}
                    className={`rounded-md px-3 py-1.5 text-sm font-semibold ${isOn ? "bg-[#f3efe4] text-[#1c1713]" : "border border-[#5a4e43]"}`}
                    onClick={() => send({ source: "button", text: `${isOn ? "Drop" : "Add"} the ${LAYER_WORDS[layer]}` })}
                  >
                    {layer} {isOn ? "on" : "off"}
                  </button>
                );
              })}
            </div>
          </div>
          <Floor score={score} step={playing ? step : -1} />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-2xl font-bold">Event log</h2>
          <p className="max-w-2xl text-sm text-[#d5c9ba]">
            All times are milliseconds of the audio clock, from the first beat. For voice, processing also contains the time
            you speak and the time the browser needs to write the words. Late notes: {lateNotes}.
          </p>
          <EventLog log={log} />
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-2xl font-bold">Test tools</h2>
          <div className="flex flex-wrap items-center gap-2">
            <button className={chip} onClick={() => runScript(DEMO)}>
              Build a track from nothing (35 seconds)
            </button>
            <button className={chip} onClick={() => runScript(BURST)}>
              Reset, then 3 prompts in 2.44 seconds
            </button>
            <label className="flex items-center gap-2 text-sm">
              Extra parser delay
              <select
                className="rounded-md border border-[#5a4e43] bg-[#2a241f] px-2 py-1.5"
                onChange={(event) => (parserDelay.current = Number(event.target.value))}
              >
                {DELAYS.map((delay) => (
                  <option key={delay} value={delay}>
                    {delay} ms
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="melody">Sung melody, as pitch and timing. It changes only the lead.</label>
            <textarea
              id="melody"
              className="h-24 rounded-md border border-[#5a4e43] bg-[#2a241f] p-3 font-mono text-xs"
              spellCheck={false}
              value={melody}
              onChange={(event) => setMelody(event.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              {PHRASES.map(({ name, notes }) => (
                <button key={name} className={chip} onClick={() => setMelody(JSON.stringify(notes))}>
                  Load: {name}
                </button>
              ))}
              <button className={`${chip} border-[#f3efe4] font-bold`} onClick={sendMelody}>
                Send as lead
              </button>
            </div>
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showClock} onChange={(event) => setShowClock(event.target.checked)} />
            Compare prompts and sounds on one clock
          </label>
          {showClock && (
            <>
              {moment ? <ClockView {...moment} /> : <p>Press Play to see the clock.</p>}
              <div className="flex flex-wrap gap-2">
                <button className={chip} disabled={!moment} onClick={() => save("disco-event-log.json", logJson)}>
                  Download the event log
                </button>
                <button className={chip} disabled={!moment} onClick={() => save("disco-timeline.json", timelineJson)}>
                  Download the timeline of prompts and sounds
                </button>
              </div>
            </>
          )}
        </section>

        <Checks />
      </div>
    </main>
  );
}
