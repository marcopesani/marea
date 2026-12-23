import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { versionOf } from "@/app/spikes/models/round";
import { models } from "@/lib/jobs/models";
import { write } from "@/lib/jobs/write";
import { folderOf, inParallel, requests } from "./files";
import { starts } from "./starts";

const [ids = "", set, repeats = "1"] = process.argv.slice(2);

const jobs = ids.split(",").flatMap((id) => {
  const model = models.find((one) => one.id === id);
  if (!model) throw new Error(`There is no model "${id}" in lib/jobs/models.ts`);
  mkdirSync(folderOf(id), { recursive: true });
  return requests
    .filter((request) => request.set === set)
    .flatMap((request) => Array.from({ length: Number(repeats) }, (_, turn) => ({ model, request, turn })));
});

await inParallel(jobs, async ({ model, request, turn }) => {
  const file = `${folderOf(model.id)}/${request.id}-${turn}.json`;
  if (existsSync(file)) return;
  const start = starts[request.start];
  const written = await write(model, start, request.request);
  const version = versionOf(start, written);
  writeFileSync(file, JSON.stringify({ written, song: version?.song ?? start }));
  const result = version ? `${version.refused.length} changes refused` : "no usable answer";
  console.log(`${model.id} ${request.id} ${turn}: ${written.milliseconds} ms, $${written.dollars.toFixed(4)}, ${result}`);
});
