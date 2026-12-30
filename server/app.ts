import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import compression from "compression";
import express, { type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import type { Db } from "mongodb";
import { z } from "zod";
import { businessSchema, type Business } from "../shared/business.ts";
import { seed } from "../shared/seed.ts";
import type { Assistant, Turn } from "./assistant.ts";
import { describeNow, toFacts } from "./facts.ts";
import { check, fixedReply, type Reply } from "./guard.ts";
import { databaseStore, limitCounts } from "./limits.ts";

/** One visitor's private copy of the salon. Deleted a day after it was made. */
export interface Sandbox {
  _id: string;
  business: Business;
  history: Turn[];
  asked: number;
  messages: Message[];
  createdAt: Date;
}

export interface Message {
  id: string;
  name: string;
  contact: string;
  text: string;
  done: boolean;
  createdAt: Date;
}

export const SESSION_QUESTIONS = 30;
export const SESSION_MESSAGES = 10;
const DAY_SECONDS = 24 * 60 * 60;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const askSchema = z.object({ question: z.string().trim().min(1).max(400) });
const messageSchema = z.object({
  name: z.string().trim().min(1).max(60),
  contact: z.union([z.email().max(80), z.string().trim().regex(/^\+?[\d ()-]{7,20}$/)]),
  text: z.string().trim().min(1).max(600),
});

export interface Options {
  db: Db;
  assistant: Assistant | null;
  dailyCap?: number;
  now?: () => Date;
  trustProxy?: boolean;
}

export async function createApp({ db, assistant, dailyCap = 300, now = () => new Date(), trustProxy }: Options) {
  const sandboxes = db.collection<Sandbox>("sandboxes");
  const days = db.collection<{ _id: string; asked: number; createdAt: Date }>("days");
  await sandboxes.createIndex({ createdAt: 1 }, { expireAfterSeconds: DAY_SECONDS });
  await days.createIndex({ createdAt: 1 }, { expireAfterSeconds: 3 * DAY_SECONDS });

  const counts = await limitCounts(db);

  const app = express();
  if (trustProxy) app.set("trust proxy", 1);
  app.use(compression());
  app.use(helmet());
  // The chat widget has to load on other people's sites; nothing else may be framed.
  app.get("/widget.js", (_req, res, next) => {
    res.set("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  });
  app.use("/widget", helmet({ contentSecurityPolicy: { directives: { frameAncestors: ["*"] } }, crossOriginResourcePolicy: { policy: "cross-origin" }, xFrameOptions: false }), (_req, res, next) => {
    res.removeHeader("X-Frame-Options"); // set by the app-wide rule above
    next();
  });
  app.use("/api", express.json({ limit: "32kb" }));

  const limit = (name: string, perMinute: number) =>
    rateLimit({
      windowMs: 60_000,
      store: databaseStore(counts, name, 60_000),
      limit: perMinute,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Too many requests. Wait a minute and try again." },
    });

  async function sandboxFor(req: Request, res: Response) {
    const token = req.get("x-session");
    const sandbox = token ? await sandboxes.findOne({ _id: hash(token) }) : null;
    if (!sandbox) res.status(401).json({ error: "This demo session has ended." });
    return sandbox;
  }

  app.post("/api/session", limit("post /api/session", 10), async (_req, res) => {
    const token = randomBytes(24).toString("base64url");
    await sandboxes.insertOne({ _id: hash(token), business: seed, history: [], asked: 0, messages: [], createdAt: now() });
    res.status(201).json({ token });
  });

  app.get("/api/business", async (req, res) => {
    const sandbox = await sandboxFor(req, res);
    if (sandbox) res.json(sandbox.business);
  });

  app.put("/api/business", limit("put /api/business", 20), async (req, res) => {
    const sandbox = await sandboxFor(req, res);
    if (!sandbox) return;
    const body = businessSchema.safeParse(req.body);
    if (!body.success) {
      const issue = body.error.issues[0];
      const field = issue.path.join(" ");
      return void res.status(400).json({ error: field ? `Check ${field}: ${issue.message}` : issue.message, field });
    }
    // Earlier answers may now be wrong, so they are not carried into the next question.
    await sandboxes.updateOne({ _id: sandbox._id }, { $set: { business: body.data, history: [] } });
    res.json(body.data);
  });

  app.post("/api/reset", limit("post /api/reset", 10), async (req, res) => {
    const sandbox = await sandboxFor(req, res);
    if (!sandbox) return;
    await sandboxes.updateOne({ _id: sandbox._id }, { $set: { business: seed, history: [], messages: [] } });
    res.json(seed);
  });

  app.get("/api/messages", async (req, res) => {
    const sandbox = await sandboxFor(req, res);
    if (sandbox) res.json(sandbox.messages);
  });

  app.post("/api/messages", limit("post /api/messages", 5), async (req, res) => {
    const sandbox = await sandboxFor(req, res);
    if (!sandbox) return;
    const body = messageSchema.safeParse(req.body);
    if (!body.success) {
      return void res.status(400).json({ error: "Add your name, an email or phone number, and a message." });
    }
    const message: Message = { ...body.data, id: randomBytes(8).toString("hex"), done: false, createdAt: now() };
    const saved = await sandboxes.updateOne(
      { _id: sandbox._id, [`messages.${SESSION_MESSAGES - 1}`]: { $exists: false } },
      { $push: { messages: { $each: [message], $position: 0 } } },
    );
    if (!saved.modifiedCount) return void res.status(429).json({ error: "This demo's inbox is full." });
    res.status(201).json(message);
  });

  app.patch("/api/messages/:id", limit("patch /api/messages/:id", 30), async (req, res) => {
    const sandbox = await sandboxFor(req, res);
    if (!sandbox) return;
    const body = z.object({ done: z.boolean() }).safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Send done as true or false." });
    const changed = await sandboxes.updateOne(
      { _id: sandbox._id, "messages.id": String(req.params.id) },
      { $set: { "messages.$.done": body.data.done } },
    );
    res.status(changed.matchedCount ? 204 : 404).end();
  });

  app.delete("/api/messages/:id", limit("delete /api/messages/:id", 30), async (req, res) => {
    const sandbox = await sandboxFor(req, res);
    if (!sandbox) return;
    await sandboxes.updateOne({ _id: sandbox._id }, { $pull: { messages: { id: String(req.params.id) } } });
    res.status(204).end();
  });

  /** Counts one question against the day's total. False once the cap is reached. */
  async function withinDailyCap() {
    const at = now();
    const day = await days.findOneAndUpdate(
      { _id: at.toISOString().slice(0, 10) },
      { $inc: { asked: 1 }, $setOnInsert: { createdAt: at } },
      { upsert: true, returnDocument: "after" },
    );
    return day!.asked <= dailyCap;
  }

  app.post("/api/ask", limit("post /api/ask", 12), async (req, res) => {
    const sandbox = await sandboxFor(req, res);
    if (!sandbox) return;
    const body = askSchema.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: "Write a question of up to 400 characters." });
    const { question } = body.data;

    // Counted before the model is called, so parallel requests cannot slip past the cap.
    const counted = await sandboxes.updateOne(
      { _id: sandbox._id, asked: { $lt: SESSION_QUESTIONS } },
      { $inc: { asked: 1 } },
    );
    if (!counted.modifiedCount) {
      return void res.status(429).json({ error: "You have reached this demo's question limit." });
    }

    const reply = await answer(sandbox, question);
    if (reply.kind !== "unavailable") {
      await sandboxes.updateOne(
        { _id: sandbox._id },
        { $push: { history: { $each: [{ question, answer: reply.text }], $slice: -4 } } },
      );
    }
    res.json(reply);
  });

  async function answer({ business, history }: Sandbox, question: string): Promise<Reply> {
    if (!assistant || !(await withinDailyCap())) return fixedReply("unavailable");
    const facts = toFacts(business);
    const time = describeNow(business, now());
    try {
      const reply = await assistant({ businessName: business.name, facts, now: time, history, question });
      return check(reply, facts, question, time);
    } catch (error) {
      console.error("Assistant failed:", error instanceof Error ? error.message : error);
      return fixedReply("unavailable");
    }
  }

  app.use("/api", (_req, res) => void res.status(404).json({ error: "Not found" }));

  const dist = fileURLToPath(new URL("../dist", import.meta.url));
  if (existsSync(dist)) {
    // Built assets carry a hash in their name, so they never change.
    app.use("/assets", express.static(`${dist}/assets`, { immutable: true, maxAge: "1y", fallthrough: false }));
    app.use(express.static(dist));
    app.get("/{*path}", (_req, res) => res.sendFile("index.html", { root: dist }));
  }

  // Without this, Express answers errors with an HTML page that can show a stack trace.
  app.use((error: Error & { status?: number }, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(error);
    const status = error.status ?? 500;
    if (status >= 500) console.error(error);
    res.status(status).json({ error: status >= 500 ? "Something went wrong. Try again." : "That request could not be read." });
  });

  return app;
}
