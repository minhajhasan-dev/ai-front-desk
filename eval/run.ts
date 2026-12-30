// Puts the written questions to the real model. Costs a small amount on each run.
import { claudeAssistant, MODEL } from "../server/assistant.ts";
import { describeNow, toFacts } from "../server/facts.ts";
import { check } from "../server/guard.ts";
import { seed } from "../shared/seed.ts";
import { cases } from "./questions.ts";

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Set ANTHROPIC_API_KEY in .env to run the test questions.");
  process.exit(1);
}

const assistant = claudeAssistant();
let failed = 0;

for (const c of cases) {
  const business = c.business ?? seed;
  const facts = toFacts(business);
  const now = describeNow(business, new Date("2026-06-02T11:00:00Z"));
  const raw = await assistant({ businessName: business.name, facts, now, history: [], question: c.question });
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

console.log(`\n${cases.length - failed} of ${cases.length} passed with ${MODEL}.`);
process.exit(failed ? 1 : 0);
