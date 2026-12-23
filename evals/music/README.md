# Can a small, fast model learn musical taste?

This eval compares two entries of `lib/jobs/models.ts` on the same requests. It was made to teach DeepSeek V4.1 Flash, and it works for any model of the list.

- `requests.json`: 24 requests. Improve the lessons with the 12 `practice` requests only. The 12 `test` requests are for the final check, so do not read their songs to fix something.
- `starts.ts`: the songs that play when the request arrives: a small beat, silence, a sung melody without chords, a waltz, a house track.
- `run.mts` writes the songs with the same code as the app. `duel.mts` shows two songs as scores to a judge model, without names and in both orders.

```bash
export OPENROUTER_API_KEY=...
npx tsx --conditions=react-server evals/music/run.mts deepseek-taught,deepseek/deepseek-v4.1-flash-1214 practice 2
npx tsx --conditions=react-server evals/music/duel.mts deepseek-taught deepseek/deepseek-v4.1-flash-1214 practice google/gemini-helium
```

One song costs about $0.001. One duel costs about $0.014 with Gemini Helium and $0.035 with Gemini 4 Neon or Kimi K3.1 Pro. The judges read the notes, they do not hear the sound.

## What the taught model gets

1. **Another way to write music** (`lib/music/notation.ts`): chord symbols and lines such as `1:1.5 -:.5 5:.5 >:.5`, never MIDI numbers.
2. **An arranger** (`compile.ts`, `chords.ts`, `check.ts`): code does the voice leading, moves old tracks to new chords, fills loops and moves long notes that fight with their chord. It never changes the notes of a voice.
3. **An ear** (`ear.ts`): the chords that agree with each bar of a sung melody.
4. **Lessons** (`school.ts`): harmony, melody, rhythm, arrangement, what great musicians do, and a short plan before the notes.

## Results, 2026-12-23

| Duel | Requests | Judge | Won | Mean scores |
| --- | --- | --- | --- | --- |
| Lessons only, against the plain prompt | practice | Gemini Helium | 13 of 24 | 6.63 : 6.77 |
| Notation and arranger only, against the plain prompt | practice | Gemini Helium | 16 of 24 | 7.25 : 6.64 |
| Final version, against the plain prompt | test | Gemini 4 Neon | 20 of 24 | 7.70 : 6.01 |
| Final version, against the plain prompt | test | Kimi K3.1 Pro | 19 of 24 | 8.09 : 7.30 |
| Final version, against Claude Opus 5.6 | 7 practice requests | Gemini 4 Neon | 0 of 14 | 6.21 : 8.89 |

The 24 duels with one judge are 12 songs, each judged in both orders. The first two rows are 24 songs, judged once.

Tried and left out: a second call that listens back and corrects (14 of 24, scores 7.33 : 7.42, 2 seconds more), three songs at once and a quick choice (14 of 24, three times the cost), and low reasoning effort (7 to 37 seconds).
