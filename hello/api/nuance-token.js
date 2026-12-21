import { createTokenHandler } from "../src/server/token-route.js";

export default createTokenHandler({
  apiKey: process.env.NUANCE_API_KEY,
  vercel: true,
});
