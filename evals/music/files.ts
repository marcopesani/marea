import list from "./requests.json";

export type Request = { id: string; set: string; start: string; request: string; skill: string };
export const requests: Request[] = list;

/** One folder for the songs of each model. Git ignores it. The scripts run from the root of the repository. */
export const folderOf = (model: string) => `evals/music/out/${model.replace("/", "_")}`;

export async function inParallel<Job>(jobs: Job[], work: (job: Job) => Promise<void>, workers = 12) {
  const left = [...jobs];
  const worker = async () => {
    for (let job = left.shift(); job; job = left.shift()) {
      await work(job).catch((error) => console.error(String(error).slice(0, 200)));
    }
  };
  await Promise.all(Array.from({ length: workers }, worker));
}
