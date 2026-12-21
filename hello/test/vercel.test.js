import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import health from "../api/healthz.js";

test("Vercel handlers work over Node HTTP with only a server credential and Git metadata", async (t) => {
  const env = { ...process.env };
  const realFetch = globalThis.fetch;
  t.after(() => {
    process.env = env;
    globalThis.fetch = realFetch;
  });
  process.env.NUANCE_API_KEY = "fixture-secret";
  process.env.VERCEL_GIT_COMMIT_SHA = "a".repeat(40);
  let upstream;
  globalThis.fetch = async (url, init) => {
    upstream = { url, init };
    return Response.json({ token: "st_test" });
  };
  const { default: token } = await import("../api/nuance-token.js");
  const server = createServer((req, res) => req.url === "/healthz" ? health(req, res) : token(req, res));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const host = "127.0.0.1:" + server.address().port;
  const url = "http://" + host;
  const post = origin => realFetch(url + "/api/nuance-token", { method: "POST", headers: { origin } });
  assert.equal((await post(url)).status, 403);
  assert.equal(upstream, undefined);
  const result = await post("https://" + host);
  assert.deepEqual(await result.json(), { token: "st_test", warnings: [] });
  assert.equal(upstream.init.headers.Authorization, "Bearer fixture-secret");
  assert.deepEqual(await (await realFetch(url + "/healthz")).json(), { ready: true, commit: "aaaaaaaa" });
  delete process.env.NUANCE_API_KEY;
  assert.equal((await realFetch(url + "/healthz")).status, 503);
});
