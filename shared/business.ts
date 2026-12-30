import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);
const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 09:00");
/** Money in whole minor units (pence, cents). */
const amount = z.number().int().min(0).max(1_000_000);

const uniqueIds = (rows: { id: string }[]) => new Set(rows.map((r) => r.id)).size === rows.length;

const day = z
  .object({ closed: z.boolean(), open: clockTime, close: clockTime })
  .refine((d) => d.closed || d.open < d.close, "Closing time must be after opening time");

export const businessSchema = z.object({
  name: text(60),
  phone: text(30),
  email: z.email().max(80),
  address: text(160),
  timezone: text(40).refine(isTimezone, "Unknown timezone"),
  currency: z.enum(["GBP", "EUR", "USD", "CAD", "AUD"]),
  locale: z.enum(["en-GB", "en-IE", "en-US", "en-CA", "en-AU"]),
  hour12: z.boolean(),
  hours: z.array(day).length(7),
  prices: z
    .array(z.object({ id: text(20), service: text(60), small: amount, medium: amount, large: amount }))
    .max(12)
    .refine(uniqueIds, "Two services share an id"),
  notes: z.array(z.object({ id: text(20), title: text(60), text: text(500) })).max(15).refine(uniqueIds, "Two topics share an id"),
});

export type Business = z.infer<typeof businessSchema>;

function isTimezone(zone: string) {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
