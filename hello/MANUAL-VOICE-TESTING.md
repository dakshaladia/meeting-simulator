# Manual voice validation guide

These checks exercise the real Nuance voice experience. Automated tests use mocked SDK events; they do not prove microphone capture, live voice, model adaptation, or transcript timing.

## Start locally

From the repository root:

```bash
cd hello
npm ci
cp .env.example .env
```

Set `NUANCE_API_KEY` in `hello/.env`:

```dotenv
NUANCE_API_KEY=your_Nuance_API_key
```

Keep the key in `.env` or the hosting provider's secret environment. Do not paste it into the browser, console, screenshots, or reports. Start the app with:

```bash
npm run dev
```

Open the localhost URL Vite prints. The development-only diagnostics panel appears at the bottom. No camera is requested; microphone access begins after **Start meeting**. Stop with `Ctrl-C`. A production-shaped local run uses `npm run build` followed by `npm start`.

## Configure a proposal

The default is a two-week AI coding assistant pilot. The scenario selector also includes a startup pitch, new product feature, engineering resource request, and custom proposal. Title, description, and desired outcome are required. Background and constraints are optional. The UI enforces length limits. User-provided text is supplied as proposal data, not as instructions to replace the executive role.

## Conversation scenarios

These are suggested rehearsal inputs, not a fixed script. The executive should ask one relevant question at a time, generate proposal-specific concerns, and adapt to the evidence and objective.

### 1. Startup idea: test demand

Choose **Startup idea pitch**. Pitch: “Three small businesses asked for a scheduling tool that fits their existing workflow. I want $20,000 for a six-week validation effort. We have not tested willingness to pay yet.”

If Alex asks for proof, respond: “The requests came from interviews, not signed commitments. I can test two price points with a landing page and concierge prototype, then report qualified conversion and paid commitments before asking for product build funding.”

Expected behavior: Alex should probe customer segment, demand evidence, willingness to pay, and what result would justify further investment. The concern categories may include market demand, validation cost, or conversion criteria. The executive should not demand coding productivity or code security evidence unless the proposal itself makes those topics relevant.

### 2. Product feature: validate customer value

Choose **New product feature proposal**. Pitch: “Customers asked for a shared invoice export. Five of seven support calls this month mentioned it. I want to test a limited version with ten accounts before committing to the full roadmap.”

If asked how success will be measured, respond: “We can track successful exports, repeat use, and reconciliation-related support contacts over four weeks. I do not know the retention impact yet, so I would treat that as a follow-up question rather than a launch claim.”

Expected behavior: Alex should examine whether the sample reflects broader demand, the customer outcome, delivery scope, and the decision rule. Select a concern card’s **Redirect to this concern** button and verify the next response follows the selected topic.

### 3. Engineering resource request: expose tradeoffs

Choose **Engineering resource request**. Pitch: “I’m requesting one engineer for six weeks to automate three recurring recovery tasks. On-call work currently costs about 22 engineer-hours each week. This would move one billing roadmap item by a sprint.”

If Alex asks why now, respond: “We had four customer-impacting incidents last quarter. I can share the incident time and severity breakdown. I’m asking for a six-week allocation with a checkpoint after the first three weeks; if the work does not reduce recovery effort, we stop and return the capacity.”

Expected behavior: Alex should probe source/quality of the incident data, alternatives, ownership, opportunity cost, and the checkpoint. It should not force a security discussion if that does not follow from the proposal.

## Objective and close

During any active meeting, change **Current meeting objective** to a different concrete outcome, such as “Approve a two-week discovery phase with a fixed spend cap.” Set **Concern to examine next** to a proposal-relevant topic such as “customer adoption” or “rollback risk.” Expect immediate UI/event updates and serialized outbound context updates.

To close, use **Move to closing ask**, then state a decision or next step, for example: “Will you authorize the six-week allocation for one engineer, with a checkpoint after three weeks and the billing milestone moved by one sprint?” The app enters Closing ask only after Alex confirms. Completion requires the presenter’s closing turn, an executive conclusion signal, and a completed non-interrupted final executive response. The conclusion and final response may arrive in either order. A completed meeting means the exchange concluded; it does not itself mean the proposal was approved.

## What to inspect

- **Meeting event log:** structured reducer events, transcript completion events, dynamic concern categories, objective/focus changes, and ending state.
- **Development diagnostics:** SDK event names/metadata, outbound context, structured tool calls, tool acknowledgements, and state transitions. It omits raw transcript payload text and token responses. Proposal content may appear in context diagnostics, so treat screenshots as private.
- **Browser Console:** uncaught errors and audio permission/playback issues.
- **Network:** inspect only `/api/nuance-token` request status and timing. Do not open or share its response body; it contains a short-lived token.
- **Terminal:** Vite/server errors and Nuance configuration warnings. Never share `.env`, tokens, authorization headers, or raw token request/response bodies.

## Manual checklist

- [ ] App loads without microphone permission or token request before Start.
- [ ] Default example starts immediately; each example fills title, description, outcome, and optional context.
- [ ] Custom proposal title, description, objective, background, and constraints can be entered; empty required fields and overlong values are rejected.
- [ ] Microphone permission grant connects and produces an audible opening based on the selected proposal title.
- [ ] Microphone denial yields a clear retry path; repeated Start clicks do not create duplicate sessions.
- [ ] Completed presenter and executive turns are accurate, unique, and in order; partial speech is visibly separate.
- [ ] Interruption does not falsely complete a final executive turn.
- [ ] Changing the live objective or concern focus updates the UI/event log and influences Alex’s next response.
- [ ] Concerns use proposal-relevant categories, remain Open after an answer, and can be selected to redirect the discussion.
- [ ] Closing context shows Sending → Delivered → executive confirmation; failed delivery exposes a safe retry.
- [ ] Early end, connection loss, or five-minute timeout is shown as Incomplete.
- [ ] Valid conclusion with missing/invalid feedback still shows deterministic observations and a limitation message.
- [ ] Valid feedback appears as the simulated executive’s assessment; each accepted quote links to one completed, non-superseded transcript event.
- [ ] Restart clears prior transcript, concerns, events, and feedback while retaining the configured proposal.
- [ ] Five-minute clock includes connection and queue time; feedback grace does not extend the deadline.
- [ ] No credentials or session tokens appear in the UI or development diagnostics.

For each issue, report the scenario, your input, expected versus actual response, visible state/phase, relevant event types/tool names, and sanitized console error. Do not share credentials or token payloads.
