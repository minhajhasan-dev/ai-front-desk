import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MongoClient } from "mongodb";

/** A throwaway MongoDB server for the tests. Needs `mongod` installed. */
export async function startMongo() {
  const path = await mkdtemp(join(tmpdir(), "front-desk-"));
  const port = 30000 + Math.floor(Math.random() * 20000);
  const server = spawn("mongod", ["--dbpath", path, "--port", String(port), "--bind_ip", "127.0.0.1", "--quiet"], { stdio: "ignore" });
  const client = new MongoClient(`mongodb://127.0.0.1:${port}`, { serverSelectionTimeoutMS: 20_000 });
  await client.connect();
  return {
    db: client.db("test"),
    async stop() {
      await client.close();
      const exited = new Promise((done) => server.once("exit", done));
      server.kill();
      await exited;
      await rm(path, { recursive: true, force: true });
    },
  };
}
