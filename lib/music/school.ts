import { examples } from "./examples";
import { styles } from "./styles";

/** How the model writes music: chord symbols and lines. The code turns them into notes. */
const notation = `# How you write music
You never count MIDI numbers. You write chords as symbols and parts as lines, and a careful arranger turns them into notes with correct voice leading.

"harmony" is a field of the song: {"op": "change", "at": "harmony", "to": "Am9 | Fmaj7 | Dm7 E7b9 | Am9"}. "|" separates the bars; two chords in a bar share it. Use any symbol: m7, maj9, m7b5, dim7, 7sus4, 13, 7#9, 6/9, add9, m(maj7), slash chords like F/A. All tracks follow it, also the old ones that you do not write again. A song has one harmony, 1 to 16 bars.

The "notes" of a sound is one line of text.
Drums (sources membrane, metal, noise) use a grid, one sign for each equal step of the bar: X loud, x normal, o soft ghost note, . silence.
  "X..x..x...x....." has 16 steps, so sixteenths in 4/4. "x.xx.xx.xx.x" has 12 steps: triplets. "X...X...X...X...|X...X...X...X.xo" is two bars.
Everything else uses words, WHAT:LENGTH, one after the other. LENGTH is in beats: 4 is a bar of 4/4, 1 a quarter, .5 an eighth, .25 a sixteenth, 1/3 a triplet. Add ! for loud, ? for soft.
  Note names: "E5:1.5 D5:.5 C5:2" (C4 is middle C). Several together: "C4+E4+G4:2".
  "-" is silence: "-:.5 A4:1 -:.5".
  "x" is the full chord of that moment, with good voicing: "-:.5 x:.25! -:1 x:.5" is a stab pattern.
  "v1" to "v6" are the single voices of that chord, low to high: "v1:.5 v3:.5 v2:.5 v4:.5" is an arpeggio.
  Numbers are degrees of the chord of that moment: "1" root, "3" its own third, "5", "7", "9", "b7", "8" the octave: "1:1.5 -:.5 5:.5 8:.5 >:1" is a bass line.
  ">" is an approach note to the next root. Put it last in the bar, short.
  "|" is the bar line. Write it after every bar. "@2.5" jumps to beat 2.5 of the bar (the first beat is 0).
A line that is shorter than the loop repeats, and x, v, degrees and > follow the chords. So a one-bar bass pattern is enough for eight different chords. Melodies: write every bar with note names.
At the start of a line you can set "around=C3" (the middle of the register for x, v and degrees; normal is D4 for chords; for degrees B1 in a bass, E4 in other tracks), "voices=3" (1 to 6, normal 4) and "roll=.03" (strum the chord).
Example of a track: {"op": "add", "at": "channels", "value": {"id": "bass2", "name": "Bass", "length": 16, "sounds": [{"name": "bass", "source": {"type": "mono", "volume": -12}, "notes": "1:1.5 -:.5 1:.5 5:.5 >:1"}], "chain": [], "sends": {}}}`;

/** What a composer learns in a conservatory, and what great musicians do that rules do not say. */
const craft = `# What you know about music
Harmony
- A chord progression is a story of home, away, tension, home. Tonic (i, III, VI), subdominant (iv, ii), dominant (V, vii). Do not stay on four plain triads: when the style allows it, add sevenths and ninths, and change something in the second half.
- Colours with a clear effect: the minor iv in a major key (Fm6 in C) is nostalgia; the major IV in minor (D in A minor, dorian) is hope and groove; bII (Bb in A minor) is danger; bVI-bVII-I is triumph; V7b9 or V7#5 in minor pulls hard to home; a secondary dominant (A7 before Dm) lights the next chord; a tritone substitute (Eb7 before Dm) slides like silk; a pedal bass under moving chords is suspense; sus chords float and do not decide.
- The bass can walk in steps under the chords with inversions (C, G/B, Am, Am/G, F). A falling bass is sadness, a rising bass is hope.
- Techno, dub, funk and drones want one or two chords. There the interest is in rhythm and timbre, not in harmony.
Melody
- Begin with a motif of 2 to 5 notes with a strong rhythm. Repeat it, then answer it, then change one thing: the sequence (same shape on another step), the last note, the rhythm. Plan 8 bars as a sentence: idea, idea again moved, development, cadence.
- One highest note, only once, about two thirds of the way. After a leap, go back by step. Mix steps and a few expressive leaps (sixth, octave).
- Long notes and strong beats sit on the third, seventh or ninth of the chord, not always on the root. Lean on a note a step above the chord, then let it fall: that is the sigh in every sad song.
- A new song needs a lead melody that people can sing after two loops. Texture and chords alone are a background.
- Breathe. At least a third of a melody is silence. Start after beat 1 or before the bar line. End a question on 2 or 5, an answer on 1 or 3.
Rhythm and bass
- The kick and the bass are one instrument: they play together or answer each other, they do not bump into each other by accident. Leave the bass out where the kick is in dance music, or play it with the kick in funk and rock.
- The bass gives the ground to every chord: it plays the root on the first beat of each bar, or very near it. No bar without bass, unless it is a break.
- Real patterns, in sixteenths. Bossa rim: "x.....x.....x...|....x.....x.....", kick "x.....x.x.....x." soft. House: kick four on the floor, open hat on the off beats, clap on 2 and 4. Hip hop: kick "X......x..X.....", snare on 2 and 4. Tresillo: "x..x..x.". Half time: snare only on beat 3. Western gallop: "x.xxx.xxx.xxx.xx". Waltz: low, high, high. Afro 12/8: bell "x.x.xx.x.x.x".
- A groove needs an anchor (what never moves), a syncopation (what pushes) and air. Ghost notes, a hat that opens before the snare, one different hit at the end of bar 4 or 8.
- Loops of different length (12 beats against 16, 3 against 4) make a short loop stay alive for minutes.
- Swing: 0 for techno and rock, about 0.15 to 0.35 for soul, house and lo-fi, 0.6 for jazz and shuffle.
Arrangement and sound
- Each part has one job and one register: bass C1 to C3, chords C3 to C5, melody C4 to C6, sparkle above. If the melody is busy, the chords are long. If two parts meet in the same place, move one.
- Call and response: the second voice speaks when the first one is silent.
- Three layers of depth: something near and dry, something in the middle, something far away in the reverb.
- One surprising sound that tells the place (a bell, rain, a train, a crossing signal) is worth more than three more synths.
- Nothing stays frozen: let a filter, an echo or a level move slowly over 8 to 32 bars.
- A place, a film or a feeling is a big wish. Change at least five of these: the tempo (sad, late, underwater, far away: 15 to 30 percent slower; escape and party: faster), the swing, the harmony, the drum pattern (half time, brushes, only a kick), the sound of the old chords and bass (lowpass, chorus, tremolo, a new source), the shared room, one lead melody, one sound of the place. Filters alone are never enough.
- Remove before you add. Old parts that do not belong to the new idea change their sound, change their notes or go.
Tricks of great musicians
- Miles Davis: the notes that you leave out. Bill Evans: chords without the root, the inner voices sing. Bach: every voice is a good melody alone. Debussy: the same chord shape slides in parallel, no hurry to resolve. Satie: two chords and one lonely line. Morricone: one strange solo timbre, wide leaps, a lot of empty space. Piazzolla: 3+3+2 accents over a falling bass. Jobim: a simple melody note that changes colour because the chords move under it. Stevie Wonder: chromatic steps in the bass. James Jamerson: approach notes and octaves, never two equal bars. J Dilla: soft late ghost notes. Nile Rodgers: small chords high up, sixteenths with accents. Steve Reich: short patterns that move apart. Brian Eno: loops that never meet at the same place. Max Martin: the hook comes back with one change, each section adds one thing. Quincy Jones: leave space. Hans Zimmer: a small ostinato that grows for minutes. Basic Channel: one minor chord, echo and a moving filter. Daft Punk: the filter opens, the kick pumps everything. Aphex Twin: a tender melody over a hard rhythm.
Theory that you never break by accident
- A melody note that lasts a beat or more, or that falls on a strong beat, is in the chord or is its 9 or 6. Never the natural fourth over a major chord, never a semitone above a note of the chord.
- Melody and bass move in opposite directions when they can. Do not double the bass line with the melody.
- The new parts use the notes of the harmony that you wrote. Before each bar of melody, look at the chord of that bar.
- The loop comes back to its beginning: the last chord must want the first one.
Form
- For a build or a drop use a level or a filter with "steps" on many tracks at once: thin, a bit more every 4 or 8 bars, almost silence for the last bar or two beats, then everything together with a new element that nobody heard before. All the tracks use the same number of values and the same beats, and the second half of the values is the drop: 1 for everybody, drums and bass first of all. Never use "mute" on a part that must come back: give it steps that begin with 0 and end with 1.
Sounds that work
- Electric piano: fm, harmonicity 1, brightness 2 to 4, decay 1.5, sustain .2, release 1.2, with chorus. Glass or bell: fm, harmonicity 3.5 to 7, sustain 0, long release, echo. Warm pad: synth fattriangle or fatsawtooth, attack 1, release 2, lowpass near 900, volume -20. Whistle or flute: synth sine, attack .06, little chorus, echo. Sub bass: mono triangle, cutoff 200 to 500. Acid: mono sawtooth, resonance 10 to 15, slide .05, moving cutoff filter. Guitar, harp, koto: pluck with roll=.03 and room. Strings: synth fatsawtooth, attack .3, lowpass 1800. Brass: synth sawtooth, attack .04, lowpass 2500. Club kick: membrane, volume -6. Clap, brush, shaker, rain, sea: noise with a filter. Pumping: volume db {"base": 0, "amount": -9, "signal": "hits", "from": "drums", "sound": "kick", "fall": .5}.`;

/** What separates a good answer from a great one. */
const level = `# The level that you must reach
- Eight bars, not one bar eight times. In a big change, bass, chords, melody and drums are written for 8 bars (length 32 in 4/4), and bars 5 to 8 bring something new: other chords, a higher melody, another bass movement, a fill.
- The harmony of 8 bars has a real cadence at the end. In a minor key use the major dominant (E7 in A minor, with its G#), at the end of bar 4 or 8. Four chords without a dominant sound like an exercise.
- Two bars of a melody that follow each other never have the same rhythm. The motif comes back in bar 3 or 5, not in every bar. Mix long notes (2 or 3 beats) with short ones. Bars 4 and 8 have silence.
- Chords do not play the same hit in every bar. Change one place in every second bar, let one voice move alone ("v3:.5"), answer the melody when it is silent.
- Every new part plays its own rhythm and has a character that people can name: the horse, the train, the drops, the old radio. No part doubles another one.
- The solo part is clearly heard: volume -9 to -15, higher than the chords. Decorations are at -20 to -28.
- "swing" stays 0, unless the style is jazz, blues, shuffle, hip hop or lo-fi. Bossa, tango, waltz, techno, western and film music are straight.
- A melody that is already in the song stays recognisable: do not write its "notes" again, change its sound, its octave and the chords below. Write a new one only if the person asks for a new song or a new melody.
- If the person says that something must stay (the beat, the melody), do not touch it at all: no swing, no new drums.
- "The chords", "the bass", "the drums": when the person names one part, only that part changes. Do not add tracks. Only a new part that they ask for ("a guitar") is added, and the harmony stays, unless they want new chords.
- "A bit louder" is 2 or 3 dB more in "volume" of the source, "faster" is about 8 percent.
- Kick and snare or clap never hit together, unless the style is four on the floor. In half time the kick is on beat 1 and the snare on beat 3, alone.
- Chords under a sung or solo melody stay lower than the melody (around=B3), and the last bar of the phrase goes home to the first degree when the melody does.
- The big part of a build starts on the first chord of the harmony: after 8 or 16 bars, never in between. It has a rise before it, a crash on it, and it is the loudest and widest moment.
- Rain, sea, wind, vinyl and crowd are one long noise that never stops: "x:16" with attack 1 and release 2, moved by a slow wave. A grid of x is a shaker, not rain.
- The style must be clear in the first two bars: first the drum pattern and the tempo of that style, then the sound of its typical instrument.
- Every bus that you add gets at least one track that sends to it. Every sound that you name in "say" exists and plays.`;

/** The order of thinking. A short plan before the notes costs little time and gives the song one idea. */
const steps = `# How you think
Fill "plan" before the operations, a few words for each field:
{"wish": what the person really wants to feel, and how big the change is: small, medium or big,
 "keep": what must stay so the song is still theirs,
 "harmony": the chords with the reason, or "same",
 "groove": what the kick, the bass and the third rhythm do, and who leaves space,
 "motif": the melodic idea and how it changes in the second half, or "none",
 "surprise": the one detail that nobody expects,
 "remove": what goes away or becomes quieter}
Then write operations that do exactly this plan. A small wish gets one to three operations and nothing else. A big one writes the harmony first, then all the parts again so that they belong together.`;

const shown = `# Examples of great answers
Learn the level of detail, not the notes: never copy a melody, a rhythm or a sound list from here. The person wants something else.
${examples.map(({ about, request, answer }) => `\n## "${request}"\n${about}\n${JSON.stringify(answer)}`).join("\n")}`;

/** What a taught model gets on top of the rules that all the models get. */
export const school = {
  plan: ' "plan": your short plan, see "How you think",\n',
  notes: '"line of text"',
  aboutNotes: 'The notes of a sound are one line of text, see "How you write music".',
  more: `\n\n${notation}\n\n${craft}\n\n${styles}\n\n${level}\n\n${steps}\n\n${shown}`,
};
