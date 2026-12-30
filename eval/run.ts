// Puts the written questions to the real model. Costs a small amount on each run.
import { describeNow, toFacts } from "../server/facts.ts";
import { check } from "../server/guard.ts";
import { pickAssistant } from "../server/provider.ts";
import { seed } from "../shared/seed.ts";
import { cases } from "./questions.ts";

const provider = pickAssistant();
if (!provider) {
  console.error("Set ANTHROPIC_API_KEY or GEMINI_API_KEY in .env to run the test questions.");
  process.exit(1);
}
const { assistant, model } = provider;
// Free plans allow only a few requests a minute.
const pause = Number(process.env.EVAL_PAUSE_MS ?? (model.startsWith("gemini") ? 6000 : 0));
let failed = 0;

for (const c of cases) {
  const business = c.business ?? seed;
  const facts = toFacts(business);
  const now = describeNow(business, new Date("2026-06-02T11:00:00Z"));
  await new Promise((done) => setTimeout(done, pause));
  let raw;
  try {
    raw = await assistant({ businessName: business.name, facts, now, history: [], question: c.question });
  } catch (error) {
    failed++;
    console.log(`ERROR ${c.question}\n      ${(error as Error).message}`);
    continue;
  }
  const reply = check(raw, facts, c.question, now);
  const ok =
    reply.kind === c.kind &&
    (!c.source || reply.sources.some((s) => s.id === c.source)) &&
    (!c.says || c.says.test(reply.text)) &&
    !c.never?.test(reply.text);
  if (!ok) failed++;
  console.log(`${ok ? "pass" : "FAIL"}  ${c.question}`);
  // The raw reply shows whether the model or the check caused a failure.
  if (!ok) console.log(`      expected ${c.kind}, got ${reply.kind}. Model said: ${JSON.stringify(raw)}`);
}

console.log(`\n${cases.length - failed} of ${cases.length} passed with ${model}.`);
process.exit(failed ? 1 : 0);
