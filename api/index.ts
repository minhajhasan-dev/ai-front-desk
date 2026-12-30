// The API as a Vercel function. Vercel serves the built pages itself (see vercel.json).
import type { IncomingMessage, ServerResponse } from "node:http";
import { start } from "../server/start.ts";

let ready: ReturnType<typeof start> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    // Kept between requests. A failed start is forgotten, so the next request tries again.
    ready ??= start();
    const { app } = await ready;
    app(req as never, res as never);
  } catch (error) {
    ready = null;
    console.error("Could not start:", error instanceof Error ? error.message : error);
    res.statusCode = 503;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "The demo is not available right now. Try again in a minute." }));
  }
}
