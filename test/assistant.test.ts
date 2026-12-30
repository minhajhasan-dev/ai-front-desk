import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { claudeAssistant } from "../server/assistant.ts";

/** The real SDK, with a canned reply in place of the network. */
function ask(stop_reason: string, text: string) {
  const client = new Anthropic({
    apiKey: "test",
    fetch: async () =>
      Response.json({
        id: "msg",
        type: "message",
        role: "assistant",
        model: "claude-haiku-5-5",
        stop_reason,
        content: text ? [{ type: "text", text }] : [],
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
  });
  return claudeAssistant(client)({ businessName: "T", facts: [], now: "", history: [], question: "Hi" });
}

describe("reading the model's reply", () => {
  it("returns a well-formed reply", async () => {
    expect((await ask("end_turn", '{"kind":"greeting","answer":"","sources":[]}')).kind).toBe("greeting");
  });

  it.each([
    ["refusal", "I can't help with that."],
    ["refusal", ""],
    ["max_tokens", '{"kind":"ans'],
    ["end_turn", "not json"],
    ["end_turn", '{"kind":"other"}'],
  ])("treats %s %j as not knowing", async (stop, text) => {
    expect((await ask(stop, text)).kind).toBe("unknown");
  });
});
