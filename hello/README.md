# Meeting Simulator

Rehearse a two-week AI coding assistant pilot with a live Nuance executive. The React + TypeScript app has separate connection and meeting phase state, a structured executive signal channel, an event log, open concerns, a meeting objective, and a 4:15 session cap that leaves time for the later debrief.

## Local development

Requires Node.js 22.12 or newer.

```bash
npm ci
cp .env.example .env
# Set NUANCE_API_KEY in .env, then:
npm run dev
```

Open the localhost URL Vite prints and press **Start meeting**. The browser requests microphone permission when the session starts. No camera is sent. Select an objective or focus to send updated context to Alex. Alex reports raised concerns, topics, follow-up, and conclusion through typed Nuance tool calls; a presenter response never closes a concern by itself.

## Production server

The Node server serves the built Vite assets and mints session tokens through the same-origin `/api/nuance-token` endpoint. Set `NUANCE_API_KEY` in the host's secret environment; never put it in browser configuration.

```bash
npm ci
npm run build
npm start
```

`npm start` reads `.env` locally when present and uses the host's environment variables in production. The server listens on `PORT` (default 3000) and exposes `/healthz` for health checks. The planned production target is a Render Node Web Service with build command `npm ci && npm run build` and start command `npm start`.

## Checks

```bash
npm test
npm run typecheck
npm run build
```

Tests cover separate connection/meeting state transitions, structured tool handling, transcript assembly and correction, duplicate event handling, session reset, remaining-time tracking, and token endpoint configuration. Mocked tests do not prove actual microphone, avatar, or voice behavior; real browser verification is separate.

For a step-by-step real voice session plan, see [Manual voice validation](./MANUAL-VOICE-TESTING.md). The dev server includes a development-only diagnostic panel; it omits raw transcript event payloads and never records token responses.
