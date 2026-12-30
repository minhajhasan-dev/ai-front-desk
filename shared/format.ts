import type { Business } from "./business.ts";

export function money(minor: number, b: Pick<Business, "currency" | "locale">) {
  return new Intl.NumberFormat(b.locale, {
    style: "currency",
    currency: b.currency,
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(minor / 100);
}

/** "17:30" on the business's clock: "5:30 pm" or "17:30". */
export function clock(time: string, b: Pick<Business, "hour12">) {
  if (!b.hour12) return time;
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}
