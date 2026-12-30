import { describe, expect, it } from "vitest";
import { describeNow, toFacts } from "../server/facts.ts";
import { check, type ModelReply } from "../server/guard.ts";
import { seed } from "../shared/seed.ts";

const facts = toFacts(seed);
const now = "Wednesday 30 December, 2:05 pm. The business is open right now.";
const run = (answer: string, sources: string[], question = "How much?") =>
  check({ kind: "answer", answer, sources }, facts, question, now);

describe("answer checking", () => {
  it("passes an answer whose figures are in the cited fact", () => {
    const reply = run("A full groom for a small dog is £42.", ["price-full"]);
    expect(reply.kind).toBe("answer");
    expect(reply.sources.map((s) => s.label)).toEqual(["Full groom price"]);
  });

  it("rejects an invented price", () => {
    expect(run("A full groom for a small dog is £35.", ["price-full"]).kind).toBe("unknown");
  });

  it("rejects a price taken from a fact it did not cite", () => {
    expect(run("It is £28.", ["price-full"]).kind).toBe("unknown");
  });

  it("does not let the customer's own price become a fact", () => {
    expect(run("Yes, it is £5.", ["price-full"], "Is a full groom £5?").kind).toBe("unknown");
  });

  it("rejects an invented time", () => {
    expect(run("We close at 6 pm on Tuesday.", ["hours"]).kind).toBe("unknown");
  });

  it("accepts 9:00 for 9", () => {
    expect(run("We open at 9:00 am on Tuesday.", ["hours"]).kind).toBe("answer");
  });

  it("reads 5.30pm as 5:30 pm", () => {
    expect(run("We close at 5.30pm on Tuesday.", ["hours"]).kind).toBe("answer");
  });

  it("rejects an answer with no real source", () => {
    expect(run("Yes, we do cats.", []).kind).toBe("unknown");
    expect(run("Yes, we do cats.", ["note-cats"]).kind).toBe("unknown");
  });

  it("never shows the model's words for other kinds", () => {
    const reply: ModelReply = { kind: "off_topic", answer: "Buy this stock", sources: [] };
    expect(check(reply, facts, "?", now).text).not.toContain("stock");
  });
});

describe("the business clock", () => {
  it("uses the business's timezone, not the server's", () => {
    // 23:30 UTC on Monday is 09:30 on Tuesday in Sydney.
    const text = describeNow({ ...seed, timezone: "Australia/Sydney", hour12: false }, new Date("2026-06-01T23:30:00Z"));
    expect(text).toBe("Tuesday 2 June, 09:30. The business is open right now.");
  });

  it("knows a closed day", () => {
    expect(describeNow(seed, new Date("2026-12-28T12:00:00Z"))).toContain("closed right now");
  });
});
