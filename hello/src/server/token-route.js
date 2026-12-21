import { EXECUTIVE_PROMPT } from "../persona.js";
import { MEETING_TOOLS, TOOL_INSTRUCTIONS } from "../meeting-tools.js";

const API_URL = "https://api.nuancelabs.ai/session-tokens";

export function createTokenHandler({ apiKey, fetchImpl = fetch, apiUrl = API_URL } = {}) {
  return async function handleToken(request, response) {
    if (request.method !== "POST") {
      response.writeHead(405, { Allow: "POST", "Content-Type": "text/plain; charset=utf-8" });
      response.end("Method not allowed");
      return;
    }
    const origin = request.headers?.origin;
    const host = request.headers?.host;
    if (origin && host) {
      try {
        if (new URL(origin).host !== host) {
          response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
          response.end("Cross-origin token requests are not allowed");
          return;
        }
      } catch {
        response.writeHead(403);
        response.end("Invalid request origin");
        return;
      }
    }
    if (!apiKey) {
      response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("NUANCE_API_KEY is not configured on the server");
      return;
    }
    try {
      const result = await fetchImpl(apiUrl, {
        method: "POST",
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
        const detail = await result.text();
        console.error(`Nuance token request failed (${result.status}): ${detail.slice(0, 400)}`);
        response.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("The conversation service refused to start. Please try again.");
        return;
      }
      const payload = await result.json();
      if (typeof payload.token !== "string" || !payload.token) throw new Error("Token response did not include token");
      const warnings = Array.isArray(payload.warnings) ? payload.warnings.filter((warning) => typeof warning === "string") : [];
      if (warnings.length) console.error("Nuance token warnings:", warnings.join("; "));
      response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      response.end(JSON.stringify({ token: payload.token, warnings }));
    } catch (error) {
      console.error("Nuance token request failed:", error instanceof Error ? error.message : "unknown error");
      response.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Could not reach the conversation service. Check your connection and retry.");
    }
  };
}
