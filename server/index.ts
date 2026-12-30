import { start } from "./start.ts";

const { app, model } = await start().catch((error: Error) => {
  console.error(`Could not start: ${error.message}`);
  console.error("If MongoDB is not running, start it with `npm run db` in another terminal, or set MONGODB_URI in .env.");
  process.exit(1);
});

if (model) console.log(`Answering with ${model}.`);
else console.warn("No ANTHROPIC_API_KEY or GEMINI_API_KEY: the assistant will only offer to take messages.");

const port = Number(process.env.PORT) || 8787;
app.listen(port, () => console.log(`Front desk on http://localhost:${port}`));
