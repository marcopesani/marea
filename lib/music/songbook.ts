import pages from "./songbook.json";

/** Asks for the pages that are close to a wish. */
export const findPages = `A composer has a book with finished arrangements. A person asks for a change of the song that plays now. Which pages teach the composer most for this wish? Think of the style, the feeling, the form and the kind of work (a solo, new chords, a new place).
${pages.map(({ id, request, before }) => `${id}: "${request}" (before: ${before})`).join("\n")}
Answer with one JSON object: {"pages": the names of the one or two closest pages, the best one first, or [] if the wish is only a small change such as louder, faster or without drums}`;

/** The chosen pages, as the composer reads them. */
export function pagesFor(answer: string): string {
  const chosen = pages.filter(({ id }) => answer.includes(`"${id}"`)).slice(0, 2);
  if (!chosen.length) return "";
  return `\n\nPages of your songbook that are close to this wish. A master wrote them. Work at this level: the same richness of parts, the same care for form, for how bass, drums and chords lock together, for sounds that move and for their place left and right. Take patterns, sounds and settings that fit this wish and change them. Write a melody of your own.\n${chosen
    .map(({ request, before, direction, operations }) => `## "${request}" (before: ${before})\n${direction}\n${JSON.stringify(operations)}`)
    .join("\n\n")}`;
}
