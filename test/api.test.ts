import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp, SESSION_QUESTIONS } from "../server/app.ts";
import type { Ask, Assistant } from "../server/assistant.ts";
import { startMongo } from "./mongo.ts";

let mongo: Awaited<ReturnType<typeof startMongo>>;
const asked: Ask[] = [];
// Stands in for Claude: these tests cover the server, not the model.
const assistant: Assistant = async (ask) => {
  asked.push(ask);
  return { kind: "answer", answer: "We take nervous dogs.", sources: ["note-nervous"] };
};

beforeAll(async () => {
  mongo = await startMongo();
}, 30_000);
afterAll(() => mongo.stop());
beforeEach(() => mongo.db.dropDatabase());

async function start(options: Partial<Parameters<typeof createApp>[0]> = {}) {
  const app = await createApp({ db: mongo.db, assistant, ...options });
  const { body } = await request(app).post("/api/session").expect(201);
  const ask = (question: string) => request(app).post("/api/ask").set("x-session", body.token).send({ question });
  return { app, token: body.token as string, ask };
}

describe("asking", () => {
  it("answers with the source fact", async () => {
    const { ask } = await start();
    const { body } = await ask("Do you take nervous dogs?").expect(200);
    expect(body.kind).toBe("answer");
    expect(body.sources[0].label).toBe("Nervous dogs");
  });

  it("needs a session", async () => {
    const { app } = await start();
    await request(app).post("/api/ask").send({ question: "Hi" }).expect(401);
  });

  it("rejects empty and very long questions", async () => {
    const { ask } = await start();
    await ask("  ").expect(400);
    await ask("a".repeat(401)).expect(400);
  });

  it("offers a message when there is no model or it fails", async () => {
    const none = await start({ assistant: null });
    expect((await none.ask("Hi")).body.kind).toBe("unavailable");
    const broken = await start({
      assistant: async () => {
        throw new Error("down");
      },
    });
    expect((await broken.ask("Hi")).body.kind).toBe("unavailable");
  });

  it("stops at the daily cap", async () => {
    const { ask } = await start({ dailyCap: 1 });
    expect((await ask("One")).body.kind).toBe("answer");
    expect((await ask("Two")).body.kind).toBe("unavailable");
  });

  it("stops at the session limit", async () => {
    const { ask } = await start();
    await mongo.db.collection("sandboxes").updateMany({}, { $set: { asked: SESSION_QUESTIONS } });
    await ask("One more").expect(429);
  });
});
