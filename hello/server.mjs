import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTokenHandler } from "./src/server/token-route.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, "dist");
const tokenHandler = createTokenHandler({ apiKey: process.env.NUANCE_API_KEY });
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  if (url.pathname === "/healthz") {
    response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("ok");
    return;
  }
  if (url.pathname === "/api/nuance-token") {
    await tokenHandler(request, response);
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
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
    try {
      const body = await readFile(path.join(dist, "index.html"));
      response.writeHead(200, { "Content-Type": mime[".html"], "Cache-Control": "no-cache" });
      response.end(body);
    } catch {
      response.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Application is not built. Run npm run build.");
    }
  }
});

const port = Number(process.env.PORT ?? 3000);
server.listen(port, "0.0.0.0", () => console.log(`Meeting Simulator listening on ${port}`));
