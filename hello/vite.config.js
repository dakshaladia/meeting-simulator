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

export default defineConfig(({ mode }) => ({
  plugins: [tokenRoute(loadEnv(mode, process.cwd(), ""))],
}));
