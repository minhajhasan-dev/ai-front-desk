import { createHash } from "node:crypto";
import type { Store } from "express-rate-limit";
import type { Collection, Db } from "mongodb";

interface Count {
  _id: string;
  hits: number;
  expiresAt: Date;
}

export async function limitCounts(db: Db) {
  const counts = db.collection<Count>("limits");
  await counts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  return counts;
}

/**
 * Counts requests in the database rather than in memory, because on a host like
 * Vercel each copy of the server would otherwise keep its own count.
 * Addresses are hashed, and deleted shortly after the window ends.
 */
export function databaseStore(counts: Collection<Count>, name: string, windowMs: number): Store {
  const id = (key: string, window: number) => `${name}:${window}:${createHash("sha256").update(key).digest("base64url")}`;
  const current = () => Math.floor(Date.now() / windowMs);
  return {
    async increment(key) {
      const window = current();
      const resetTime = new Date((window + 1) * windowMs);
      const count = await counts.findOneAndUpdate(
        { _id: id(key, window) },
        { $inc: { hits: 1 }, $setOnInsert: { expiresAt: resetTime } },
        { upsert: true, returnDocument: "after" },
      );
      return { totalHits: count!.hits, resetTime };
    },
    async decrement(key) {
      await counts.updateOne({ _id: id(key, current()) }, { $inc: { hits: -1 } });
    },
    async resetKey(key) {
      await counts.deleteOne({ _id: id(key, current()) });
    },
  };
}
