import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTokenHandler } from "./src/server/token-route.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, "dist");
if (!process.env.NUANCE_API_KEY?.trim()) throw new Error("Set NUANCE_API_KEY before starting");
const index = await readFile(path.join(dist, "index.html"));
const version = await readFile(path.join(dist, "version.json"));
let draining = false;
const tokenHandler = createTokenHandler({ apiKey: process.env.NUANCE_API_KEY });
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

const server = createServer({
  headersTimeout: 5000, requestTimeout: 15000, connectionsCheckingInterval: 1000,
}, async (request, response) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Cache-Control", "no-store");
  if (draining) {
    response.writeHead(503, { Connection: "close" });
    return response.end("Restarting. Please retry shortly.");
  }
  let url;
  try { url = new URL(request.url, "http://localhost"); }
  catch { response.writeHead(400); return response.end(); }
  if (url.pathname === "/api/nuance-token") {
    await tokenHandler(request, response);
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }
  if (url.pathname === "/healthz") {
    response.writeHead(200, { "Content-Type": "application/json" });
    return response.end(version);
  }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); }
  catch { response.writeHead(400); response.end(); return; }
  const resolved = path.resolve(dist, `.${pathname === "/" ? "/index.html" : pathname}`);
  if (!resolved.startsWith(`${dist}${path.sep}`) && resolved !== path.join(dist, "index.html")) {
    response.writeHead(403); response.end(); return;
  }
  try {
    const body = await readFile(resolved);
    response.writeHead(200, { "Content-Type": mime[path.extname(resolved)] ?? "application/octet-stream", "Cache-Control": resolved.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-cache" });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch {
    if (path.extname(pathname)) { response.writeHead(404); response.end("Not found"); return; }
    response.writeHead(200, { "Content-Type": mime[".html"], "Cache-Control": "no-cache" });
    response.end(request.method === "HEAD" ? undefined : index);
  }
});

server.setTimeout(20_000);
function shutdown() {
  if (draining) return;
  draining = true;
  server.close();
  setTimeout(() => server.closeAllConnections(), 15_000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

const port = Number(process.env.PORT ?? 3000);
server.listen(port, "0.0.0.0", () => console.log(`Meeting Simulator listening on ${server.address().port}`));
