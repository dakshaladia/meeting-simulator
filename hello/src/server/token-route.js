import { EXECUTIVE_PROMPT } from "../persona.js";
import { MEETING_TOOLS, TOOL_INSTRUCTIONS } from "../meeting-tools.js";

const API_URL = "https://api.nuancelabs.ai/session-tokens";

const WINDOW = 60_000;

export function createTokenHandler({ apiKey, fetchImpl = fetch, timeoutMs = 10_000,
  now = Date.now, vercel = false } = {}) {
  const clients = new Map();
  let windowEnd = 0;
  let total = 0;
  let active = 0;

  return async function handleToken(request, response) {
    const headers = request.headers;
    function send(status, message, extra = {}) {
      if (response.destroyed) return;
      response.writeHead(status, {
        "Cache-Control": "no-store",
        "Content-Type": status !== 200 ? "text/plain; charset=utf-8" : "application/json",
        ...extra,
      });
      response.end(message);
    }
    if (request.method !== "POST") return send(405, "Method not allowed", { Allow: "POST" });
    const scheme = vercel || request.socket?.encrypted ? "https" : "http";
    if (!headers.host || headers.origin !== `${scheme}://${headers.host}` ||
        (headers["sec-fetch-site"] && headers["sec-fetch-site"] !== "same-origin")) {
      return send(403, "Start the meeting from this site's own page.");
    }
    if (headers["transfer-encoding"] || Number(headers["content-length"] ?? 0) !== 0) {
      return send(413, "Expected an empty request.", { Connection: "close" });
    }
    if (!apiKey?.trim()) return send(500, "The server is missing its conversation key.");

    const time = now();
    if (time >= windowEnd) {
      clients.clear();
      total = 0;
      windowEnd = time + WINDOW;
    }
    // Local protection and best-effort warm instance limits. Vercel WAF enforces the shared limit.
    const forwarded = vercel && headers["x-forwarded-for"]?.split(",").at(-1).trim();
    const client = forwarded || request.socket?.remoteAddress;
    const count = clients.get(client) ?? 0;
    if (count >= 8 || total >= 40 || active >= 4) {
      const seconds = active >= 4 ? 5 : Math.ceil((windowEnd - time) / 1000);
      return send(429, `Too many starts. Try again in ${seconds} seconds.`, { "Retry-After": seconds });
    }
    clients.set(client, count + 1);
    total++;
    active++;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    response.once?.("close", cancel);
    const timer = setTimeout(cancel, timeoutMs);
    try {
      const result = await fetchImpl(API_URL, {
        method: "POST",
        signal: controller.signal,
        redirect: "error",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          interface: "nuance_live",
          personality: { system_prompt: EXECUTIVE_PROMPT },
          interface_setup: {
            delegation: { type: "responses", responses: { model: "default", instructions: TOOL_INSTRUCTIONS, tools: MEETING_TOOLS } },
            video: { input: { camera: false } },
          },
          end_user_id: "meeting-simulator",
        }),
      });
      if (!result.ok) {
        result.body?.cancel().catch(() => {});
        console.error("Nuance refused token request", result.status);
        if ([429, 503].includes(result.status)) {
          const retry = result.headers?.get("retry-after");
          const seconds = /^[1-9][0-9]{0,5}$/.test(retry) ? Number(retry) : 30;
          return send(503, `The conversation service is busy. Try again in ${seconds} seconds.`, { "Retry-After": seconds });
        }
        if (result.status >= 400 && result.status < 500) {
          return send(502, "The conversation service refused this setup. Please contact the host.");
        }
        return send(502, "The conversation service is unavailable. Try again later.");
      }
      const payload = await result.json();
      const token = payload.token;
      if (typeof token !== "string" || !token.trim() || token.includes(apiKey)) throw new Error();
      // The SDK client treats any warning as a failed setup.
      const warnings = Array.isArray(payload.warnings) && payload.warnings.length ? ["Incomplete meeting setup"] : [];
      if (warnings.length) console.error("Nuance returned meeting setup warnings");
      send(200, JSON.stringify({ token, warnings }));
    } catch {
      if (controller.signal.aborted) return send(504, "Starting took too long. Please try again.");
      send(502, "Could not start the conversation. Please try again later.");
    } finally {
      clearTimeout(timer);
      response.off?.("close", cancel);
      active--;
    }
  };
}
