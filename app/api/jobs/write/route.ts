import { catalogue } from "@/lib/catalogue";
import { songRules } from "@/lib/core/rules";
import { models } from "@/lib/jobs/models";
import { write } from "@/lib/jobs/write";
import { isOurWav } from "@/lib/wav";

const MAX_TEXT = 300;
const MAX_SONG = 60_000;

export const maxDuration = 100;

const rules = songRules(catalogue);

// Each call costs money and some of these models are expensive, so the public
// site does not run them. Preview deployments ask for a Vercel sign-in.
export async function POST(request: Request) {
  if (process.env.VERCEL_ENV === "production") {
    return new Response("Live requests are off on the public site", { status: 403 });
  }
  const form = await request.formData();
  const model = models.find(({ id }) => id === form.get("model"));
  const asked = form.get("request");
  const song = String(form.get("song"));
  if (!model || !asked || song.length > MAX_SONG) return new Response("Bad request", { status: 400 });

  const wanted = typeof asked === "string" ? asked.slice(0, MAX_TEXT) : await asked.arrayBuffer();
  if (typeof wanted !== "string" && !(model.hears && isOurWav(wanted))) {
    return new Response("This model cannot hear this clip", { status: 400 });
  }
  try {
    return Response.json(await write(model, rules.check(JSON.parse(song)), wanted));
  } catch (error) {
    console.error(model.id, error);
    return new Response("The model did not answer", { status: 502 });
  }
}
