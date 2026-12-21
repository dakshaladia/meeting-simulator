> **Architecture revision:** This planning snapshot predates the approved frontend migration. The implementation now uses React + TypeScript + Vite, `useReducer` for meeting state, and a typed SDK adapter. See [tech-arch.md](tech-arch.md) for the current architecture. The existing Nuance SDK version and server-side token route are preserved.

## Current state

This is a **Vite + vanilla JavaScript** starter under `hello/`, with `npm run dev` and `npm run build`. It has no React dependency, no lockfile, and no `node_modules` in the project, so I could not inspect the installed SDK package or starter examples locally. The package range is `@nuancelabs/js-sdk` `^0.37.0`; the current docs describe newer SDK versions, so we need to confirm compatibility before relying on any newer behavior.

The existing implementation already mints a session token from the Vite dev server, keeps the API key out of browser code, connects on a button click, attaches the persona’s tracks, and displays persona transcript deltas. It does **not** implement the meeting simulator workflow or the deployment route required for a live link.

## Assignment requirements

The mandatory submission includes:

- A cold-start experience that reaches an ending within five minutes.
- Shared app/persona state: on-screen events must inform the persona, and conversation must update the screen.
- Honest, usable handling for microphone denial, repeat opens, idle time before Start, interruption, lost connections, capacity refusals, and early call endings.
- API key kept server side.
- A repository with `.git`, no `node_modules` or `.env`, documented install and start commands, and a working clean checkout.
- An HTTPS live link, kept up for 14 days; URL and any passcode on the first two lines of `DECISIONS.md`, and the link also entered in the submission form.
- `DECISIONS.md`, `TRANSCRIPT.md`, `DX.md`, and a continuous real-session `demo.mp4` (or a public demo link on line 3 of `DECISIONS.md` if the zip would exceed 30 MB).

The root contains templates for the three written files, but no live link or demo recording. `hello/README.md` documents the starter commands; it does not document a deployed app.

## SDK facts verified from the current docs

The documented browser flow is `createNuanceConversation({ token })`, then `connect()` and `disconnect()`. The page asks its server for a short-lived token; `POST /session-tokens` uses a bearer API key. The SDK exposes `onChange` for connection state and tracks, and `onInterfaceEvent` for transcripts and session events. It reports `connecting`, `queued`, `connected`, `disconnected`, and `failed`; documented start errors include `ApiError`, `MediaAccessError`, `PolicyCurfewError`, and `MaintenanceError`.

The current event docs confirm user and persona transcript events, `session.started`, reply completion and interruption, `error`, and `session.closed`. The persona can receive app updates through `sendInterfaceEvent` or `append`, and the page can prompt a reply with `response.create`. The assignment starter’s token request, track attachment, and transcript delta handling align with those documented APIs.

One evaluation detail needs care: transcript deltas are available live in the page, and the docs say the server can fetch the transcript after a conversation ends. The exact retrieval route and its availability to this app need confirmation before choosing server-side transcript retrieval. I could not verify the user’s requested `developer.nuance.com` URL directly; the accessible current docs are on `docs.nuancelabs.ai`.

Sources: [JavaScript SDK reference](https://docs.nuancelabs.ai/reference/js-sdk), [conversation events](https://docs.nuancelabs.ai/follow), [directing the persona](https://docs.nuancelabs.ai/talk), [conversation lifecycle](https://docs.nuancelabs.ai/how-a-conversation-works).

## Minimal architecture and staged plan

Keep Vite and vanilla JS. Use one small server endpoint to mint tokens and one browser conversation controller that owns session state, transcript capture, app events, and error presentation.

1. **Verify the SDK version and token contract.** Install the declared version in a clean checkout and inspect its exports, types, and examples. Confirm token response fields, error classes, events, and transcript retrieval before implementation.
2. **Build the live pitch loop.** Add a concise setup/start flow, a timed pitch rehearsal, a visible phase/status display, and a skeptical but fair executive prompt. Send stage changes to the persona and reflect transcript/session events in the UI. Let the user interrupt and end the session.
3. **Make outcomes evidence based.** Store completed user turns and persona turns from actual transcript events. Produce a short debrief using a small rubric, and attach quotes only when they match stored transcript text. Avoid claiming an outcome when evidence is missing.
4. **Handle failures explicitly.** Map permission failures, queued/capacity failures, connection loss, early closure, and retries to plain-language UI states. Prevent duplicate starts and ensure each new start requests a fresh token.
5. **Deploy and complete the submission.** Add a production token route, document clean install/start commands, deploy over HTTPS with the key in host secrets, then complete the decision/DX/transcript files and record the demo.

## Important files

- `hello/src/main.js` — conversation lifecycle, event handling, transcript, stage state, debrief.
- `hello/index.html` — simulator layout, progress, status, and outcome presentation.
- `hello/vite.config.js` — current development token endpoint; a production server route will be needed.
- `hello/package.json` — SDK version and run/build scripts; currently no lockfile.
- `hello/README.md` and root `README.md` — setup documentation and assignment requirements.
- `DECISIONS.md`, `DX.md`, `TRANSCRIPT.md` — required submission notes.

## Highest risk unknowns

1. **SDK compatibility:** no local install exists, and the package range starts at 0.37.0 while current docs describe later versions.
2. **Transcript-backed debrief:** confirm whether the available transcript API can be fetched after the call and how it is authenticated; otherwise use captured transcript events as the evaluation record.
3. **Production hosting:** the token route only exists in Vite’s dev server, so deployment choice and server runtime are still open.
4. **Five-minute pacing:** the cold run has a hard time limit and expects time for responses and exercises; the pitch scenario needs a tightly bounded sequence with a clear ending.
