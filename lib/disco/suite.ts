import { logJson, timelineJson } from "./export";
import { BARE_SONG, DISCO_SONG, type Song, type Track, TRACKS } from "./song";
import { type LogEntry, parseLocally, type Parser, type Request, Studio } from "./studio";

export type CheckResult = { name: string; pass: boolean; facts: string[] };
type Check = { name: string; run: () => Promise<{ [fact: string]: boolean }> };
type Prompt = { atMs: number; text: string; delayMs?: number; notes?: Request["notes"] };

// At this rate one audio block is exactly 4 ms, so a command can arrive at exactly 44480 ms.
const SAMPLE_RATE = 32000;
const TICK_MS = 20;
/** About -66 dB. */
const AUDIBLE = 0.0005;
/** -100 dB. The browser adds the notes in any order, so two equal sessions differ by up to 0.0000005. */
const SAME = 0.00001;
const DM7 = ["Dm7", "Dm7", "Fmaj7", "G"];
const DM7_SONG: Song = { ...DISCO_SONG, chords: DM7 };

const toSample = (ms: number) => Math.round((ms / 1000) * SAMPLE_RATE);
const toMs = (sample: number) => (sample / SAMPLE_RATE) * 1000;
const isNear = (one: number, other: number, tolerance: number) => Math.abs(one - other) < tolerance;
/** The same JSON for the same values, whatever the order of the keys. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, one) =>
    one && typeof one === "object" && !Array.isArray(one) ? Object.fromEntries(Object.entries(one).sort()) : one,
  );
const isEqual = (one: unknown, other: unknown) => canonical(one) === canonical(other);

/** Lets the promises that are ready run before the audio goes on. */
const settle = () => new Promise((done) => setTimeout(done));

/**
 * Plays a session with the studio of the page, faster than real time. The browser stops the audio
 * every 20 ms, so prompts, parser delays and planning happen at exact times of the audio clock.
 */
export async function renderSession(song: Song, seconds: number, prompts: Prompt[]) {
  const context = new OfflineAudioContext(TRACKS.length + 1, seconds * SAMPLE_RATE, SAMPLE_RATE);
  const wakeUps: { atMs: number; run: () => void }[] = [];
  const parse: Parser = async (request, current) => {
    const delay = prompts.find(({ text }) => text === request.text)?.delayMs;
    if (delay) await new Promise<void>((run) => wakeUps.push({ atMs: studio.now() + delay, run }));
    if (request.text === "crash") throw new Error("The parser broke");
    return parseLocally(request, current);
  };
  const studio = new Studio(context, { song, parse });

  // One channel for each track before the mixer, and the last one for the mix.
  const merger = context.createChannelMerger(TRACKS.length + 1);
  TRACKS.forEach((track, i) => studio.band.buses[track].connect(merger, 0, i));
  studio.band.output.connect(merger, 0, TRACKS.length);
  merger.connect(context.destination);

  const sent: Promise<void>[] = [];
  async function wake(atMs: number) {
    const runs = [
      ...wakeUps.filter((one) => one.atMs <= atMs + 0.001).map((one) => one.run),
      ...prompts
        .filter((one) => one.atMs === atMs)
        .map(({ text, notes }) => () => void sent.push(studio.send({ source: "test", text, notes }))),
    ];
    wakeUps.splice(0, wakeUps.length, ...wakeUps.filter((one) => one.atMs > atMs + 0.001));
    if (runs.length > 0) {
      runs.forEach((run) => run());
      await settle();
    }
    studio.tick();
  }

  await wake(0);
  for (let atMs = TICK_MS; atMs < seconds * 1000; atMs += TICK_MS) {
    void context.suspend(atMs / 1000).then(async () => {
      await wake(atMs);
      await context.resume();
    });
  }
  const buffer = await context.startRendering();
  await Promise.all(sent);

  const channel = (track: Track | "mix") => buffer.getChannelData(track === "mix" ? TRACKS.length : TRACKS.indexOf(track));
  return {
    song: studio.song,
    log: studio.log,
    lateNotes: studio.lateNotes,
    timeline: studio.timeline(),
    channel,
    /** The time of the first sound of a track in the rendered samples. */
    firstSound(track: Track) {
      const at = channel(track).findIndex((sample) => Math.abs(sample) > AUDIBLE);
      return at < 0 ? Infinity : toMs(at);
    },
    /** True when a hit starts at this time: quiet just before it, loud just after it. */
    hitsAt(track: Track, atMs: number) {
      const peak = (fromMs: number, untilMs: number) =>
        channel(track)
          .subarray(toSample(fromMs), toSample(untilMs))
          .reduce((highest, sample) => Math.max(highest, Math.abs(sample)), 0);
      return peak(atMs, atMs + 5) > 0.1 && peak(atMs, atMs + 5) > 4 * peak(atMs - 5, atMs - 0.1);
    },
    isSilent(track: Track | "mix", fromMs: number, untilMs: number) {
      return channel(track).subarray(toSample(fromMs), toSample(untilMs)).every((sample) => Math.abs(sample) <= AUDIBLE);
    },
  };
}
type Rendered = Awaited<ReturnType<typeof renderSession>>;

/** True when these tracks sound the same in both sessions, sample by sample. */
function sameSound(one: Rendered, other: Rendered, tracks: readonly Track[], fromMs = 0, untilMs = Infinity) {
  return tracks.every((track) => {
    const [a, b] = [one, other].map((session) => {
      const samples = session.channel(track);
      return samples.subarray(toSample(fromMs), Math.min(samples.length, toSample(untilMs)));
    });
    return a.length === b.length && a.every((sample, i) => Math.abs(sample - b[i]) < SAME);
  });
}

const others = (...tracks: Track[]) => TRACKS.filter((track) => !tracks.includes(track));
const byText = (log: LogEntry[], text: string) => log.find((entry) => entry.text === text)!;
const isRising = (times: number[]) => times.every((time, i) => Number.isFinite(time) && (i === 0 || time >= times[i - 1]));
/** The longest time without any sound in the mix. */
function longestGap({ channel }: Rendered) {
  let last = 0;
  let longest = 0;
  channel("mix").forEach((sample, i) => {
    if (Math.abs(sample) <= AUDIBLE) return;
    longest = Math.max(longest, i - last);
    last = i;
  });
  return toMs(longest);
}

const ADD = "Bring in a tambourine";
const DROP = "Drop the tambourine on the next bar";
const addAt = { atMs: 44480, text: ADD };
/** Checks 3 and 4 use the same session, 56 seconds long. */
let withTambourine: Promise<Rendered> | undefined;
const renderWithTambourine = () => (withTambourine ??= renderSession(DM7_SONG, 56, [addAt]));

export const CHECKS: Check[] = [
  {
    name: "1. Three prompts in 2.44 seconds",
    async run() {
      const played = await renderSession(BARE_SONG, 18, [
        { atMs: 3000, text: "Add chords" },
        { atMs: 3900, text: "Give it a disco feel" },
        { atMs: 5440, text: "Use Dm7 for two bars, then Fmaj7, then G" },
      ]);
      const starts = played.log.map(({ promptStartMs }) => promptStartMs);
      const [chords, disco] = played.log.map(({ audioApplyMs }) => audioApplyMs!);
      const gap = longestGap(played);
      const beats = Array.from({ length: Math.floor((18000 - disco) / 500) }, (_, i) => disco + i * 500);
      return {
        [`The log has 3 prompts at ${starts.join(", ")} ms, a span of ${starts[2] - starts[0]} ms`]:
          isEqual(starts, [3000, 3900, 5440]),
        [`Final song: style ${played.song.style}, chords ${played.song.chords.join(" ")}, harmony on`]:
          played.song.style === "disco" && isEqual(played.song.chords, DM7) && played.song.activeLayers.harmony,
        [`Chords are silent before ${chords} ms and heard at ${played.firstSound("harmony").toFixed(1)} ms`]:
          played.isSilent("harmony", 0, chords) && isNear(played.firstSound("harmony"), chords, 5),
        [`The disco kick is in the audio on all ${beats.length} beats from ${disco} ms`]:
          beats.every((beat) => played.hitsAt("kick", beat)),
        [`${played.lateNotes} late notes, longest silence in the mix ${gap.toFixed(0)} ms`]:
          played.lateNotes === 0 && gap < 250,
      };
    },
  },
  {
    name: "2. A new sound changes only that sound",
    async run() {
      const text = "Make the chords sound more like an organ";
      // Not the default sounds, so a value that is lost is seen.
      const { percussion } = DM7_SONG.instruments;
      const song: Song = {
        ...DM7_SONG,
        instruments: { ...DM7_SONG.instruments, bass: "synth bass", percussion: { ...percussion, tambourine: true } },
      };
      const [without, played] = await Promise.all([
        renderSession(song, 10, []),
        renderSession(song, 10, [{ atMs: 5200, text }]),
      ]);
      const applied = byText(played.log, text).audioApplyMs!;
      const expected = structuredClone(song);
      expected.instruments.harmony = "organ";
      return {
        [`instruments.harmony: ${song.instruments.harmony} to ${played.song.instruments.harmony}`]:
          played.song.instruments.harmony === "organ",
        "Every other value of the song is deeply equal to before": isEqual(played.song, expected),
        "Bass, drums and lead sound the same, sample by sample, as a session without the prompt":
          sameSound(played, without, others("harmony")),
        [`The chords sound the same until ${applied} ms and different after it`]:
          sameSound(played, without, ["harmony"], 0, applied) && !sameSound(played, without, ["harmony"], applied, applied + 500),
      };
    },
  },
  {
    name: "3. The tambourine enters on the beat",
    async run() {
      const played = await renderWithTambourine();
      const { promptStartMs, audioApplyMs } = byText(played.log, ADD);
      const sound = played.firstSound("tambourine");
      return {
        [`promptStartMs ${promptStartMs}`]: promptStartMs === 44480,
        [`audioApplyMs ${audioApplyMs}, the next beat`]: audioApplyMs === 44500,
        [`First tambourine sample at ${sound.toFixed(2)} ms, ${(sound % 500).toFixed(2)} ms after a beat`]:
          isNear(sound, 44500, 5),
        "No tambourine sound before the beat": played.isSilent("tambourine", 0, 44500),
      };
    },
  },
  {
    name: "4. The tambourine leaves on the next bar",
    async run() {
      const drop = { atMs: 52480, text: DROP };
      const [kept, played] = await Promise.all([renderWithTambourine(), renderSession(DM7_SONG, 56, [addAt, drop])]);
      withTambourine = undefined;
      const { audioApplyMs } = byText(played.log, DROP);
      return {
        [`Prompt at 52480 ms, in the second pass of the loop. audioApplyMs ${audioApplyMs}, bar ${audioApplyMs! / 2000}`]:
          audioApplyMs === 54000,
        "The tambourine plays without a change until the bar starts": sameSound(played, kept, ["tambourine"], 0, 54000),
        "It is silent 5 ms after the bar starts, until the end": played.isSilent("tambourine", 54005, 56000),
        "Without the prompt it plays in that bar": !kept.isSilent("tambourine", 54005, 56000),
        "All other tracks sound the same, sample by sample, as without the prompt": sameSound(played, kept, others("tambourine")),
      };
    },
  },
  {
    name: "5. Parser time and waiting time are separate",
    async run() {
      const played = await renderSession(DM7_SONG, 12, [{ atMs: 10100, text: ADD, delayMs: 300 }]);
      const { promptStartMs, processingMs, quantizationWaitMs, audioApplyMs } = byText(played.log, ADD);
      const total = played.firstSound("tambourine") - promptStartMs;
      return {
        [`processingMs ${processingMs}, the parser was made 300 ms slower`]: isNear(processingMs!, 300, 5),
        [`quantizationWaitMs ${quantizationWaitMs}, from 10400 ms to the beat at 10500 ms`]:
          isNear(quantizationWaitMs!, 100, 5),
        [`audioApplyMs - promptStartMs = ${audioApplyMs! - promptStartMs} = ${processingMs} + ${quantizationWaitMs}`]:
          isNear(audioApplyMs! - promptStartMs, processingMs! + quantizationWaitMs!, 0.01),
        [`In the audio, the first sound is ${total.toFixed(1)} ms after the prompt`]:
          isNear(total, processingMs! + quantizationWaitMs!, 5),
      };
    },
  },
  {
    name: "6. The exported files are on one clock",
    async run() {
      const played = await renderSession(BARE_SONG, 14, [
        { atMs: 1200, text: "Give it a disco feel", delayMs: 900 },
        { atMs: 1500, text: "Add chords" },
        { atMs: 3100, text: "Add the bass", delayMs: 40 },
        { atMs: 5020, text: ADD },
        { atMs: 8300, text: DROP },
      ]);
      const session = { ...played, bpm: 120, outputLatencyMs: null };
      const log = JSON.parse(logJson(session)) as {
        commands: LogEntry[];
        snapshots: { atMs: number; song: Song }[];
      };
      const { events } = JSON.parse(timelineJson(session)) as {
        events: { atMs: number; lane: string; track?: Track; kind?: string }[];
      };
      const tambourine = events.filter(({ track, kind }) => track === "tambourine" && kind === "note");
      const [added, dropped] = [ADD, DROP].map((text) => byText(log.commands, text));
      return {
        [`${log.commands.length} commands, prompt times never go back`]:
          log.commands.length === 5 && isRising(log.commands.map(({ promptStartMs }) => promptStartMs)),
        "For each command: prompt, then parser ready, then audio":
          log.commands.every(({ promptStartMs, parsedMs, audioApplyMs }) => isRising([promptStartMs, parsedMs!, audioApplyMs!])),
        [`${log.snapshots.length} snapshots of the song, times never go back, the last one is the final song`]:
          log.snapshots.length === 5 &&
          isRising(log.snapshots.map(({ atMs }) => atMs)) &&
          isEqual(log.snapshots.at(-1)!.song, played.song),
        [`${events.length} events in the timeline, times never go back`]:
          events.length > 100 && isRising(events.map(({ atMs }) => atMs)),
        [`Tambourine notes in the file: first at ${tambourine[0]?.atMs} ms, last at ${tambourine.at(-1)?.atMs} ms`]:
          tambourine[0]?.atMs === added.audioApplyMs && tambourine.at(-1)!.atMs < dropped.audioApplyMs!,
        "The rendered audio starts and stops at the same times":
          isNear(played.firstSound("tambourine"), added.audioApplyMs!, 5) &&
          played.isSilent("tambourine", dropped.audioApplyMs! + 5, 14000),
      };
    },
  },
  {
    name: "Race: a slow old prompt does not undo a newer one",
    async run() {
      const played = await renderSession(DM7_SONG, 8, [
        { atMs: 2100, text: "Make the chords an organ and add a tambourine", delayMs: 2000 },
        { atMs: 2500, text: "Make the chords strings" },
      ]);
      const [slow, fast] = played.log;
      return {
        [`The newer prompt is applied at ${fast.audioApplyMs} ms, the older one at ${slow.audioApplyMs} ms`]:
          fast.audioApplyMs! < slow.audioApplyMs!,
        [`The chords stay on ${played.song.instruments.harmony}`]: played.song.instruments.harmony === "strings",
        "The part of the old prompt that nobody changed still works": isNear(
          played.firstSound("tambourine"),
          slow.audioApplyMs!,
          5,
        ),
      };
    },
  },
  {
    name: "Error: unknown words and a broken parser do not touch the music",
    async run() {
      const without = await renderSession(DM7_SONG, 6, []);
      const played = await renderSession(DM7_SONG, 6, [
        { atMs: 2100, text: "What time is it" },
        { atMs: 2200, text: "crash" },
      ]);
      const statuses = played.log.map(({ status }) => status);
      return {
        [`Log: ${statuses.join(", ")}`]: isEqual(statuses, ["not understood", "failed"]),
        "The song is the same": isEqual(played.song, DM7_SONG),
        "All tracks sound the same, sample by sample, as without the prompts": sameSound(played, without, TRACKS),
      };
    },
  },
  {
    name: "Edge: a new tempo starts on a bar and moves the beats after it",
    async run() {
      const played = await renderSession(DM7_SONG, 10, [
        { atMs: 2100, text: "150 bpm" },
        { atMs: 5300, text: ADD },
      ]);
      const kicks = [3000, 3500, 4000, 4400, 4800, 5200];
      const { audioApplyMs } = byText(played.log, ADD);
      return {
        [`Kicks in the audio at ${kicks.join(", ")} ms, and none at 4500 ms`]:
          kicks.every((beat) => played.hitsAt("kick", beat)) && !played.hitsAt("kick", 4500),
        [`The next change follows the new beats: ${audioApplyMs} ms`]: isNear(audioApplyMs!, 5600, 0.01),
      };
    },
  },
  {
    name: "Edge: a prompt exactly on a beat waits for the next beat",
    async run() {
      const played = await renderSession(DM7_SONG, 4, [{ atMs: 2500, text: ADD }]);
      return {
        [`Prompt at 2500 ms, first sound at ${played.firstSound("tambourine").toFixed(1)} ms`]:
          played.log[0].audioApplyMs === 3000 && isNear(played.firstSound("tambourine"), 3000, 5),
      };
    },
  },
  {
    name: "Sung notes change only the lead",
    async run() {
      const notes = [
        { pitch: 69, startMs: 90, durationMs: 230 },
        { pitch: 72, startMs: 610, durationMs: 260 },
        { pitch: 74, startMs: 1080, durationMs: 900 },
      ];
      const without = await renderSession(DM7_SONG, 8, []);
      const played = await renderSession(DM7_SONG, 8, [{ atMs: 2700, text: "Sung", notes }]);
      const lead = played.timeline.filter((event) => event.track === "lead" && event.kind === "note");
      return {
        [`leadMelody: ${JSON.stringify(played.song.leadMelody)}`]: isEqual(played.song.leadMelody, [
          { pitch: 69, start: 0, length: 0.5 },
          { pitch: 72, start: 1, length: 0.5 },
          { pitch: 74, start: 2, length: 1.75 },
        ]),
        [`The lead plays at ${lead.slice(0, 3).map(({ atMs }) => atMs).join(", ")} ms, from the start of a bar`]:
          isEqual(lead.slice(0, 3).map(({ atMs }) => atMs), [4000, 4500, 5000]) &&
          isNear(played.firstSound("lead"), 4000, 5),
        "All other tracks sound the same, sample by sample, as without the melody": sameSound(played, without, others("lead")),
      };
    },
  },
];

/** Runs one check. A crash is a failed check. */
export async function runCheck({ name, run }: Check): Promise<CheckResult> {
  try {
    const facts = Object.entries(await run());
    return {
      name,
      pass: facts.every(([, isTrue]) => isTrue),
      facts: facts.map(([fact, isTrue]) => (isTrue ? fact : `FAILED: ${fact}`)),
    };
  } catch (error) {
    return { name, pass: false, facts: [`FAILED: ${error}`] };
  }
}
