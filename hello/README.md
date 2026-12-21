# Executive Meeting Rehearsal

Practice pitching an idea, proposal, or initiative to a live Nuance executive persona. Choose an example or enter a custom proposal, desired outcome, background, and constraints. The default is the two-week AI coding assistant pilot so a reviewer can start immediately. Proposal context is treated as untrusted data; it cannot replace the executive role or tool instructions.

The React + TypeScript app keeps connection and meeting phase state separate, synchronizes objective and concern-focus changes in both directions, and records executive-generated concern categories. Its transcript event log supports the existing evidence-validated executive feedback pipeline. One five-minute deadline begins on **Start**; a bounded eight-second grace period allows transcript events to arrive just after the optional feedback tool call.

## Local development

Requires Node.js 22.12 or newer.

```bash
npm ci
cp .env.example .env
# Set NUANCE_API_KEY in .env, then:
npm run dev
```

Open the localhost URL Vite prints. Pick an example or enter a proposal title, description, and desired meeting outcome; background and constraints are optional. Press **Start meeting** and allow microphone access. No camera is sent. During a meeting, change its objective or enter/select a concern to redirect Alex. Executive-raised concerns remain explicitly Open; a presenter answer does not close one automatically.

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

The closing request distinguishes pending, delivered, failed, and executive-confirmed states. Proposal and objective context updates are serialized. Transcript corrections supersede prior evidence events, and partial, interrupted, revised, and completed turns are distinct. Connection, queueing, conversation, and feedback grace all count against the Start-anchored five-minute deadline. Executive feedback and meeting completion are validated independently; deterministic observations remain available when feedback is missing or invalid.

Tests cover session lifecycle, synchronization, custom proposal validation, dynamic concern categories, five proposal domains, transcript integrity, feedback evidence checks, deadline behavior, and token endpoint configuration. Mocked tests do not prove actual microphone, voice, Nuance tool-call reliability, or transcript timing; real browser verification is separate.

For real voice testing, see [Manual voice validation](./MANUAL-VOICE-TESTING.md). The dev server includes a development-only diagnostics panel; it omits raw transcript event payloads and never records token responses.
