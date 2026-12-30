// Runs the app with a keyword stand-in for Claude, to look at the screens without an API key.
import { createApp } from "../server/app.ts";
import type { Assistant } from "../server/assistant.ts";
import { startMongo } from "./mongo.ts";

const standIn: Assistant = async ({ question, facts }) => {
  const topic = /nervous/i.test(question) ? "note-nervous" : /open/i.test(question) ? "hours" : /groom/i.test(question) && !/cat/i.test(question) ? "price-full" : null;
  const fact = facts.find((f) => f.id === topic);
  return fact
    ? { kind: "answer", answer: fact.text, sources: [fact.id] }
    : { kind: "unknown", answer: "", sources: [] };
};

const mongo = await startMongo();
const app = await createApp({ db: mongo.db, assistant: standIn });
const port = Number(process.env.PORT) || 8787;
app
  .listen(port, () => console.log(`Preview (stand-in assistant) on http://localhost:${port}`))
  .on("error", (error) => {
    console.error(`Preview could not start: ${error.message}. Stop the other server, or set PORT.`);
    void mongo.stop().then(() => process.exit(1));
  });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => void mongo.stop().then(() => process.exit()));
