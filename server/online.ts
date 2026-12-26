// GET /api/race for the online version on Vercel. Locally, server/index.ts does this job.
import type { IncomingMessage, ServerResponse } from "node:http";
import { getRaceSetup, pollIfDue } from "./live.ts";

const MAX_WAIT_MS = 5_000; // a slow İETT must not keep the player waiting

export default async function handler(_req: IncomingMessage, res: ServerResponse): Promise<void> {
  await Promise.race([pollIfDue(), new Promise((done) => setTimeout(done, MAX_WAIT_MS))]);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  // Vercel answers everyone from one shared copy for a minute, so many players cost one request.
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
  res.end(JSON.stringify(getRaceSetup()));
}
