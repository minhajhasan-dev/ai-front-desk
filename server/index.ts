import { MongoClient } from "mongodb";
import { createApp } from "./app.ts";
import { claudeAssistant } from "./assistant.ts";

const client = new MongoClient(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/front-desk", {
  serverSelectionTimeoutMS: 5000,
});
try {
  await client.connect();
} catch (error) {
  console.error(`Cannot reach MongoDB: ${(error as Error).message}`);
  console.error("Start it with `npm run db` in another terminal, or set MONGODB_URI in .env.");
  process.exit(1);
}

const hasKey = Boolean(process.env.ANTHROPIC_API_KEY);
if (!hasKey) console.warn("ANTHROPIC_API_KEY is not set: the assistant will only offer to take messages.");

const app = await createApp({
  db: client.db(),
  assistant: hasKey ? claudeAssistant() : null,
  dailyCap: Number(process.env.DAILY_QUESTION_CAP) || 300,
  trustProxy: process.env.TRUST_PROXY === "1",
});

const port = Number(process.env.PORT) || 8787;
app.listen(port, () => console.log(`Front desk on http://localhost:${port}`));
