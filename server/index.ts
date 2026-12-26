// Runs the game page and its API on one port. The API key stays here, never in the browser.
import express from "express";
import { createServer as createVite } from "vite";
import { getRaceSetup, startLiveData } from "./live.ts";

const PORT = 5173;
const app = express();
app.use(express.json({ limit: "20kb" }));

app.get("/api/race", (_req, res) => {
  res.json(getRaceSetup());
});

// RECORDED_ONLY=1 skips the live services, to test the saved data.
if (!process.env.RECORDED_ONLY) startLiveData();

const vite = await createVite({ server: { middlewareMode: true }, appType: "spa" });
app.use(vite.middlewares);

app.listen(PORT, "127.0.0.1", () => console.log(`Game running at http://localhost:${PORT}`));
