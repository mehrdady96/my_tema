// Builds the online version into .vercel/output, the folder format Vercel publishes as it is.
import fs from "node:fs";
import { build } from "vite";

const out = ".vercel/output";
fs.rmSync(out, { recursive: true, force: true });

// Publish the newest race this laptop has seen, in case the online server can't reach İBB.
const newest = [".cache/last-race.json", "server/data/fallback.json"].find((file) => fs.existsSync(file));
const useNewestRace = {
  name: "newest-race",
  enforce: "pre",
  load: (id) => (id.replaceAll("\\", "/").endsWith("server/data/fallback.json") ? fs.readFileSync(newest, "utf8") : null),
};

await build({ logLevel: "warn", build: { outDir: `${out}/static`, chunkSizeWarningLimit: 2000 } });
await build({
  logLevel: "warn",
  publicDir: false,
  plugins: [useNewestRace],
  build: {
    ssr: "server/online.ts",
    outDir: `${out}/functions/api/race.func`,
    rollupOptions: { output: { entryFileNames: "index.mjs" } },
  },
});

fs.writeFileSync(`${out}/functions/api/race.func/.vc-config.json`, JSON.stringify({
  runtime: "nodejs24.x", handler: "index.mjs", launcherType: "Nodejs", maxDuration: 30, regions: ["fra1"],
}, null, 2));
fs.writeFileSync(`${out}/config.json`, JSON.stringify({
  version: 3,
  routes: [
    { src: "/assets/(.*)", headers: { "Cache-Control": "public, max-age=31536000, immutable" }, continue: true },
    { handle: "filesystem" },
  ],
}, null, 2));
console.log("Online version ready, with race data from", JSON.parse(fs.readFileSync(newest, "utf8")).fetchedAt);
