import { beforeEach, expect, test, vi } from "vitest";
import { startSongs } from "@/app/spikes/models/songs";
import { ask } from "./ask";
import { models } from "./models";
import { writeTaught } from "./taught";

vi.mock("server-only", () => ({}));
vi.mock("./ask");

const { taught, ...model } = models.find(({ id }) => id === "deepseek-taught")!;
const spent = { outputTokens: 100, reasoningTokens: 0, dollars: 0.001 };
const faster = (tempo: number) => ({
  text: JSON.stringify({ operations: [{ op: "change", at: "tempo", to: tempo }] }),
  ...spent,
});

/** Answers for the search in the book, the three takes and the listener, in this order. */
const answers = (...list: (ReturnType<typeof faster> | string | Error)[]) => {
  for (const one of list) {
    if (one instanceof Error) vi.mocked(ask).mockRejectedValueOnce(one);
    else vi.mocked(ask).mockResolvedValueOnce(typeof one === "string" ? { text: one, ...spent } : one);
  }
};
const written = () => writeTaught({ ...model, taught: taught! }, startSongs.small, "faster");

beforeEach(() => {
  vi.mocked(ask).mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

test("the take that the listener chooses becomes the song, and all the calls are paid", async () => {
  answers('{"pages": []}', faster(101), faster(102), faster(103), '{"best": 2}');
  const { made, dollars } = await written();
  expect(made?.song.tempo).toBe(102);
  expect(dollars).toBeCloseTo(0.005);
});

test("a take that fails or cannot be read does not count for the listener", async () => {
  answers('{"pages": []}', new Error("no connection"), "Sorry", faster(103));
  expect((await written()).made?.song.tempo).toBe(103);
});

test("without a listener the first take plays", async () => {
  answers('{"pages": []}', faster(101), faster(102), faster(103), new Error("no connection"));
  expect((await written()).made?.song.tempo).toBe(101);
});

test("without the songbook the model still writes", async () => {
  answers(new Error("no connection"), faster(101), faster(102), faster(103), '{"best": 3}');
  expect((await written()).made?.song.tempo).toBe(103);
});

test("when all the takes fail, the reason is reported", async () => {
  answers('{"pages": []}', new Error("one"), new Error("two"), new Error("three"));
  await expect(written()).rejects.toThrow("one");
});

test("the chosen pages of the book reach the composer", async () => {
  answers('{"pages": ["samba"]}', faster(101), faster(102), faster(103), '{"best": 1}');
  await written();
  expect(vi.mocked(ask).mock.calls[1][0].content).toContain('"A samba for a morning on the beach"');
});
