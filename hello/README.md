# Meeting Simulator

Rehearse a two-week AI coding assistant pilot with a live Nuance executive. The React + TypeScript app has separate connection and meeting phase state, structured persona signals, a transcript evidence log, and one five-minute deadline that starts on **Start**. It reserves 45 seconds for evaluation and final results, leaving up to 4:15 for connection and conversation.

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

The closing request distinguishes pending, delivered, failed, and executive-confirmed states. Objective and focus context updates are serialized. Transcript corrections supersede prior evidence events, and partial, interrupted, revised, and completed turns are distinct. The reducer derives the full-experience deadline from the Start timestamp; Nuance's session clock is recorded separately and cannot reset it. A slow or queued connection consumes conversation time, then ends incomplete with the reserved results window intact.

Tests cover separate connection/meeting state transitions, synchronization and retry, deadline behavior, persona vocabulary, transcript assembly/correction/deduplication, session reset, and token endpoint configuration. Mocked tests do not prove actual microphone, avatar, voice, or Nuance transcript timing; real browser verification is separate. Milestone 3 should bound evaluation by the remaining 45-second reserve and show “results unavailable” on timeout instead of extending the experience.

For a step-by-step real voice session plan, see [Manual voice validation](./MANUAL-VOICE-TESTING.md). The dev server includes a development-only diagnostic panel; it omits raw transcript event payloads and never records token responses.
