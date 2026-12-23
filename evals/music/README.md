# Can a small, fast model learn musical taste?

This eval compares two entries of `lib/jobs/models.ts` on the same requests. It was made to teach DeepSeek V4.1 Flash, and it works for any model of the list.

- `requests.json`: 24 requests. Improve the lessons with the 12 `practice` requests only. The 12 `test` requests are for the final check, so do not read their songs to fix something.
- `starts.ts`: the songs that play when the request arrives: a small beat, silence, a sung melody without chords, a waltz, a house track.
- `run.mts` writes the songs with the same code as the app. `duel.mts` shows two songs as scores to a judge model, without names and in both orders.
- `teach.mts` writes the pages of `pages.json` that the songbook does not have yet. Claude Opus 5.6 writes them, for $0.10 to $0.23 each.

```bash
export OPENROUTER_API_KEY=...
npx tsx --conditions=react-server evals/music/run.mts deepseek-taught,deepseek/deepseek-v4.1-flash-1214 practice 2
npx tsx --conditions=react-server evals/music/duel.mts deepseek-taught deepseek/deepseek-v4.1-flash-1214 practice google/gemini-helium
```

One song of the taught model costs about $0.02, most of it for the listener. One duel costs about $0.014 with Gemini Helium and $0.035 with Gemini 4 Neon or Kimi K3.1 Pro. The judges read the notes, they do not hear the sound.

## What the taught model gets

1. **Another way to write music** (`lib/music/notation.ts`): chord symbols and lines such as `1:1.5 -:.5 5:.5 >:.5`, never MIDI numbers.
2. **An arranger** (`compile.ts`, `chords.ts`, `check.ts`): code does the voice leading, moves old tracks to new chords, fills loops and moves long notes that fight with their chord. It never changes the notes of a voice.
3. **An ear** (`ear.ts`): the chords that agree with each bar of a sung melody.
4. **Lessons** (`school.ts`, `styles.ts`, `examples.ts`): harmony, melody, rhythm, arrangement, patterns of 26 styles, what great musicians do, and a short plan before the notes.
5. **A songbook** (`songbook.json`): 49 finished arrangements in the same notation, written by Claude Opus 5.6. The model first names the one or two pages that are closest to the request, and reads only those.
6. **A listener** (`listener.ts`): the model writes three versions at the same time and Gemini Helium chooses one.

## Results against Claude Opus 5.6 with the plain prompt, 2026-12-23

All on the 12 practice requests, in both orders.

| Version | Judge | Won | Mean scores |
| --- | --- | --- | --- |
| First version | Gemini 4 Neon | 1 of 24 | 6.54 : 8.89 |
| Four full examples, stricter lessons | Gemini Helium | 4 of 48 | 7.09 : 8.64 |
| No semitone clashes between parts, big moments on the right bar | Gemini Helium | 11 of 48 | 7.36 : 8.55 |
| Patterns of 26 styles | Gemini Helium | 11 of 48 | 7.42 : 8.48 |
| Faults of the arranger corrected | Gemini Helium | 10 of 48 | 7.58 : 8.46 |
| Songbook with 11 pages | Gemini Helium | 13 of 48 | 7.51 : 8.44 |
| Songbook with 35 pages | Gemini Helium | 20 of 48 | 7.75 : 8.26 |
| The same, three versions and a listener | Gemini Helium | 10 of 24 | 8.02 : 8.35 |
| The same, three versions and a listener | Gemini 4 Neon | 11 of 24 | 8.08 : 8.47 |

The last version takes 13 seconds (median), Opus 28 seconds. The songbook now has 49 pages. That version is not measured yet.

Limits of these numbers:

- They come from the practice requests, which were used to improve the lessons. There is no final test yet.
- Another model proposed 40 of the topics of the songbook without seeing the requests. Some topics are still close to practice and test requests (techno, space, cello, tango), so the 12 `test` requests are no longer secret for this version. A final test needs new requests.
- Gemini Helium is the listener and also one of the judges.

Low reasoning effort gave about the same number of wins (19 of 48 with 35 pages), took 11 to 40 seconds, and 5 of 24 songs had no answer.

## Results against the plain prompt, first version, 2026-12-23

| Duel | Requests | Judge | Won | Mean scores |
| --- | --- | --- | --- | --- |
| Lessons only | practice | Gemini Helium | 13 of 24 | 6.63 : 6.77 |
| Notation and arranger only | practice | Gemini Helium | 16 of 24 | 7.25 : 6.64 |
| Everything | test | Gemini 4 Neon | 20 of 24 | 7.70 : 6.01 |
| Everything | test | Kimi K3.1 Pro | 19 of 24 | 8.09 : 7.30 |

The duels with one judge are 12 songs, each judged in both orders. The first two rows are 24 songs, judged once.

Tried and left out: a second call that listens back and corrects (14 of 24, scores 7.33 : 7.42, 2 seconds more).
