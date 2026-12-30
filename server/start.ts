import { MongoClient } from "mongodb";
import { createApp } from "./app.ts";
import { pickAssistant } from "./provider.ts";

/** Connects to the database and builds the app from the environment settings. */
export async function start() {
  const client = new MongoClient(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/front-desk", {
    serverSelectionTimeoutMS: 5000,
  });
  await client.connect();

  const provider = pickAssistant();
  const app = await createApp({
    // "test" is MongoDB's fallback when the address names no database.
    db: client.db(client.options.dbName === "test" ? "front-desk" : undefined),
    assistant: provider?.assistant ?? null,
    dailyCap: Number(process.env.DAILY_QUESTION_CAP) || 300,
    trustProxy: process.env.TRUST_PROXY === "1",
  });
  return { app, model: provider?.model };
}
