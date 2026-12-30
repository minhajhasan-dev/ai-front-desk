import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp, SESSION_QUESTIONS } from "../server/app.ts";
import type { Ask, Assistant } from "../server/assistant.ts";
import { seed } from "../shared/seed.ts";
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

describe("the owner's changes", () => {
  it("reach the next question, only for that visitor", async () => {
    const mine = await start();
    const theirs = await start();
    const notes = [{ id: "nervous", title: "Nervous dogs", text: "Mornings only." }];
    await request(mine.app).put("/api/business").set("x-session", mine.token).send({ ...seed, notes }).expect(200);
    await mine.ask("Nervous?");
    expect(asked.at(-1)!.facts.find((f) => f.id === "note-nervous")!.text).toBe("Mornings only.");
    await theirs.ask("Nervous?");
    expect(asked.at(-1)!.facts.find((f) => f.id === "note-nervous")!.text).toContain("We never sedate");
  });

  it("are validated, and can be undone", async () => {
    const { app, token } = await start();
    const put = (body: object) => request(app).put("/api/business").set("x-session", token).send(body);
    await put({ ...seed, timezone: "Mars/Base" }).expect(400);
    await put({ ...seed, hours: seed.hours.map((d) => ({ ...d, closed: false, close: "08:00" })) }).expect(400);
    await put({ ...seed, phone: "01632 960000" }).expect(200);
    const { body } = await request(app).post("/api/reset").set("x-session", token).expect(200);
    expect(body.phone).toBe(seed.phone);
  });
});

describe("limits per address", () => {
  it("hold across copies of the server", async () => {
    const one = await start();
    const two = await start();
    const codes: number[] = [];
    // Two sessions are used already; ten a minute are allowed.
    for (let i = 0; i < 10; i++) codes.push((await request(i % 2 ? one.app : two.app).post("/api/session")).status);
    expect(codes).toContain(201);
    expect(codes.at(-1)).toBe(429);
  });
});

describe("bad requests", () => {
  it("get a JSON error, not an HTML page", async () => {
    const { app } = await start();
    const bad = await request(app).post("/api/ask").set("content-type", "application/json").send("{oops").expect(400);
    expect(bad.body.error).toBeTruthy();
    const huge = await request(app).post("/api/ask").send({ question: "a".repeat(40_000) }).expect(413);
    expect(huge.body.error).toBeTruthy();
  });

  it("cannot repeat an id, and say which field is wrong", async () => {
    const { app, token } = await start();
    const put = (body: object) => request(app).put("/api/business").set("x-session", token).send(body).expect(400);
    await put({ ...seed, prices: [seed.prices[0], seed.prices[0]] });
    expect((await put({ ...seed, phone: "1".repeat(40) })).body.error).toContain("Check phone");
  });
});

describe("messages", () => {
  const message = { name: "Sam", contact: "sam@example.com", text: "Do you groom cats?" };

  it("are saved, ticked off and deleted", async () => {
    const { app, token } = await start();
    const as = (r: request.Test) => r.set("x-session", token);
    const { body } = await as(request(app).post("/api/messages")).send(message).expect(201);
    await as(request(app).patch(`/api/messages/${body.id}`)).send({ done: true }).expect(204);
    expect((await as(request(app).get("/api/messages"))).body).toMatchObject([{ name: "Sam", done: true }]);
    await as(request(app).delete(`/api/messages/${body.id}`)).expect(204);
    expect((await as(request(app).get("/api/messages"))).body).toEqual([]);
  });

  it("need a way to reply", async () => {
    const { app, token } = await start();
    await request(app).post("/api/messages").set("x-session", token).send({ ...message, contact: "me" }).expect(400);
  });
});

describe("the widget", () => {
  it("may be framed elsewhere, unlike the rest of the app", async () => {
    const { app } = await start();
    const widget = await request(app).get("/widget");
    expect(widget.headers["content-security-policy"]).toContain("frame-ancestors *");
    expect(widget.headers["x-frame-options"]).toBeUndefined();
    const home = await request(app).get("/");
    expect(home.headers["content-security-policy"]).toContain("frame-ancestors 'self'");
  });
});
