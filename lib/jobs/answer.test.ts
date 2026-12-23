import { expect, test } from "vitest";
import { readAnswer } from "./answer";

test("finds the JSON inside a code block", () => {
  const text = 'Here it is:\n```json\n{"heard": "faster", "operations": [{"op": "remove", "at": "bass"}]}\n```';
  expect(readAnswer(text)).toEqual({
    heard: "faster",
    direction: "",
    operations: [{ op: "remove", at: "bass" }],
    say: "",
  });
});

test.each(["", "Sorry, I cannot do that.", '{"heard": "faster"', '{"say": "ok"}'])(
  "gives nothing for an answer that is not valid: %s",
  (text) => expect(readAnswer(text)).toBeNull(),
);
