import type { Fact } from "./facts.ts";

export interface ModelReply {
  kind: "answer" | "unknown" | "greeting" | "off_topic";
  answer: string;
  sources: string[];
}

export interface Reply {
  kind: ModelReply["kind"] | "unavailable";
  text: string;
  sources: Fact[];
}

export const fixed = {
  unknown: "I don't have that information, so I won't guess. Leave a message and the team will reply.",
  greeting: "Hello! Ask me about prices, opening hours or what your dog needs before a visit.",
  off_topic: "I can only help with questions about this salon.",
  unavailable: "I can't answer right now. Leave a message and the team will reply.",
} as const;

export const fixedReply = (kind: keyof typeof fixed): Reply => ({ kind, text: fixed[kind], sources: [] });

const MONEY = /(?:[£€$]\s?(\d[\d,]*(?:\.\d+)?))|(?:(\d[\d,]*(?:\.\d+)?)\s?(?:pounds|euros|dollars|GBP|EUR|USD))/gi;

const amounts = (text: string) => [...text.matchAll(MONEY)].map((m) => Number((m[1] ?? m[2]).replaceAll(",", "")));

// "9:00" and "9" are the same figure, and so are "5.30pm" and "5:30 pm".
const figures = (text: string) =>
  (text
    .replaceAll(/(\d)\.(\d\d)(?=\s?[ap]\.?m)/gi, "$1:$2")
    .replaceAll(/(\d):00\b/g, "$1").replaceAll(/(\d),(\d{3})/g, "$1$2").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

/**
 * The model is asked to stay within the facts. This checks that it did, and only
 * a checked answer reaches the customer in the model's own words:
 * it must cite a real fact, every price must appear in a cited fact, and every
 * other number must appear in a cited fact, the question or the current time.
 */
export function check(reply: ModelReply, facts: Fact[], question: string, now: string): Reply {
  if (reply.kind !== "answer") return fixedReply(reply.kind);

  const sources = facts.filter((f) => reply.sources.includes(f.id));
  const text = reply.answer.trim();
  if (!sources.length || !text) return fixedReply("unknown");

  const cited = sources.map((f) => f.text).join(" ");
  const prices = new Set(amounts(cited));
  const numbers = new Set(figures(`${cited} ${question} ${now}`));
  const invented = amounts(text).some((a) => !prices.has(a)) || figures(text).some((n) => !numbers.has(n));

  return invented ? fixedReply("unknown") : { kind: "answer", text, sources };
}
