import { GoogleGenAI } from "@google/genai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { geminiAssistant } from "../server/gemini.ts";

afterEach(() => vi.unstubAllGlobals());

/** The real SDK, with a canned reply in place of the network. */
async function ask(status: string, text: string) {
  const sent: { url: string; body: any }[] = [];
  vi.stubGlobal("fetch", async (input: Request | string | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    sent.push({ url: request.url, body: await request.json() });
    return Response.json({ id: "i", status, steps: [{ type: "model_output", content: [{ type: "text", text }] }] });
  });
  const assistant = geminiAssistant("test-model", new GoogleGenAI({ apiKey: "test" }));
  const reply = await assistant({ businessName: "T", facts: [], now: "noon", history: [{ question: "a", answer: "b" }], question: "Hi" });
  return { reply, sent };
}

describe("reading Gemini's reply", () => {
  it("sends the history and reads a complete reply", async () => {
    const { reply, sent } = await ask("completed", '{"kind":"greeting","answer":"","sources":[]}');
    expect(reply.kind).toBe("greeting");
    expect(sent[0].url).toContain("/interactions");
    expect(sent[0].body).toMatchObject({ model: "test-model", store: false });
    expect(sent[0].body.input).toHaveLength(3);
  });

  it.each([
    ["incomplete", '{"kind":"greeting","answer":"","sources":[]}'],
    ["completed", "not json"],
  ])("treats %s %j as not knowing", async (status, text) => {
    expect((await ask(status, text)).reply.kind).toBe("unknown");
  });
});
