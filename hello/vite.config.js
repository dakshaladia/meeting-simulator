import { execFileSync } from "node:child_process";
import { defineConfig, loadEnv } from "vite";
import { createTokenHandler } from "./src/server/token-route.js";

function tokenRoute(env) {
  const handler = createTokenHandler({ apiKey: env.NUANCE_API_KEY });
  return {
    name: "nuance-token-route",
    configureServer(server) {
      server.middlewares.use("/api/nuance-token", (request, response) => void handler(request, response));
    },
  };
}

const sha = process.env.VERCEL_GIT_COMMIT_SHA ||
  execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (!/^[a-f0-9]{40,64}$/i.test(sha)) throw new Error("Invalid release commit");
const commit = sha.slice(0, 8);

export default defineConfig(({ mode, command }) => ({
  define: { "import.meta.env.VITE_COMMIT_SHA": JSON.stringify(commit) },
  plugins: [{
    name: "release-version",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ commit }) });
    },
  }, command === "serve" && tokenRoute(loadEnv(mode, process.cwd(), "NUANCE_API_KEY"))],
}));
