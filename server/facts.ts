import type { Business } from "../shared/business.ts";
import { clock, DAYS, money } from "../shared/format.ts";

export interface Fact {
  id: string;
  label: string;
  text: string;
}

/** Everything the assistant may say, one citable entry per topic. */
export function toFacts(b: Business): Fact[] {
  const hours = b.hours
    .map((d, i) => `${DAYS[i]}: ${d.closed ? "closed" : `${clock(d.open, b)} to ${clock(d.close, b)}`}`)
    .join("; ");
  return [
    { id: "contact", label: "Contact details", text: `${b.name}. Address: ${b.address}. Phone: ${b.phone}. Email: ${b.email}.` },
    { id: "hours", label: "Opening hours", text: hours },
    ...b.prices.map((p) => ({
      id: `price-${p.id}`,
      label: `${p.service} price`,
      text: `${p.service}: small dog ${money(p.small, b)}, medium dog ${money(p.medium, b)}, large dog ${money(p.large, b)}.`,
    })),
    ...b.notes.map((n) => ({ id: `note-${n.id}`, label: n.title, text: n.text })),
  ];
}

/** The current moment on the business's clock, so "are you open now?" can be answered. */
export function describeNow(b: Business, now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: b.timezone,
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const time = `${parts.hour}:${parts.minute}`;
  const today = b.hours[DAYS.indexOf(parts.weekday as (typeof DAYS)[number])];
  const isOpen = !today.closed && time >= today.open && time < today.close;
  return `${parts.weekday} ${parts.day} ${parts.month}, ${clock(time, b)}. The business is ${isOpen ? "open" : "closed"} right now.`;
}
