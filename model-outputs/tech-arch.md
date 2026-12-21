# Meeting Simulator: System Architecture

## Product goal and boundaries

The app lets one presenter rehearse a two-week AI coding assistant pilot pitch with a busy executive. The executive is concise, skeptical but fair, probes productivity, code quality, security, cost, and success criteria, and adapts to the presenter’s evidence and selected objective. One 300-second experience deadline begins on Start; up to 255 seconds are available for connection and conversation, with 45 seconds reserved for evaluation and final results. The evaluator remains a later milestone and must time out inside that reserve.

The browser is React + TypeScript + Vite. `useReducer` owns the authoritative meeting state. A focused conversation manager wraps the installed Nuance SDK. A same-origin Node endpoint mints short-lived tokens while keeping the Nuance API key server-side. The product is single-user and in-memory: no accounts, database, integrations, or transcript retrieval endpoint.

## System and feature view

```mermaid
flowchart LR
  Presenter[Presenter] <--> UI[React meeting UI]
  UI -->|typed actions| Reducer[Meeting reducer]
  Reducer -->|authoritative snapshot| UI
  UI -->|objective, focus, closing request| Manager[Conversation manager]
  Manager -->|append context| SDK[Nuance SDK 0.37.1]
  SDK <-->|audio, lifecycle, interface events, tools| Live[Nuance Live]
  SDK -->|completed transcript events| Assembler[Transcript assembler]
  Assembler -->|turns + event IDs| Reducer
  SDK -->|structured tool calls| Manager
  Manager -->|validated signals| Reducer
  Browser[Browser] -->|POST token| Token[Same-origin token endpoint]
  Token -->|server API key| API[Nuance token API]
  API -->|short-lived token| Token
  Token --> SDK
  Host[Render Node Web Service] --> UI
```

| Feature | Presenter interaction | Persona input | App-visible result |
|---|---|---|---|
| Scenario and objective | Choose pilot decision, safe scope, or success measure | Objective context is appended to the active meeting; changed objective is preserved for next session too | Current objective and proposal context are visible and event-logged |
| Discussion focus | Select productivity, quality, security, cost, or success criteria | Focus is appended as a request for the executive to probe that concern | Focus changes immediately; persona response is allowed to adapt naturally |
| Closing control | Ask to move toward the closing discussion | Sends an instruction to ask for a clear decision or next step, without ending the meeting | Phase moves to closing ask; only a subsequent presenter turn permits the conclusion signal |
| Executive signals | No presenter action required | Nuance tool calls report objection, current topic, follow-up, closing request, or conclusion | Typed state updates and provenance-bearing event records; an objection stays open absent explicit resolution rules |
| Time and connection | Start, end, restart | Remaining time is sent as brief pacing context at thresholds | Connection status and meeting phase are distinct; unexpected ending is incomplete |
| Transcript | Speak or interrupt | SDK completion events, not partial deltas, define the committed text | Ordered completed turns and structured event log support a future evidence-linked debrief |

## Component responsibilities and data flow

### UI (`hello/src/App.tsx`, `main.tsx`, `style.css`)

The UI presents the scenario/objective, executive identity, connection state, meeting phase, elapsed and remaining time, concern cards, transcript, event log, and closing/end/restart controls. It dispatches reducer actions through a `ConversationManager`; it does not call Nuance APIs. Setup-time objective/focus choices remain local until a session begins, then are included in initial persona context. During an active session, changes are sent as one-way context updates. This avoids a state effect that could echo persona-originated changes back to the persona.

### Meeting state (`meeting-state.ts`, `types.ts`)

One state tree contains connection state, meeting phase, objective/focus, current topic, open concerns, completed turns, active partial turn, event log, timing, and user-facing message. The connection enum is `ready | connecting | queued | connected | disconnected | failed`; the meeting phase enum is `setup | initial-pitch | executive-objections | follow-up-discussion | closing-ask | completed | incomplete`.

The reducer owns phase transitions. Structured signals are accepted only when valid for the current phase. An executive conclusion tool signal and completed, non-interrupted executive turn may arrive in either order; both are required after the presenter has made a turn in closing ask. An early end, connection loss, refused start, or conversation deadline becomes incomplete. A transcript answer never automatically resolves an objection. Presenter closing request, delivered context, failed delivery, and executive-confirmed phase are separate states.

### Conversation manager (`conversation.ts`)

This adapter uses `createNuanceConversation`, registers `onChange`, `onInterfaceEvent`, and `onToolCall` before `connect`, maps actual SDK lifecycle values, and owns media track attach/detach. It requests a token for each new run and rejects token responses that report missing required tool configuration. It guards repeated starts and duplicate tool-call IDs, applies structured tool results with `sendToolResult`, and disconnects on explicit end/disposal. It sends app context with SDK `append`; the initial opening uses the verified `response.create` interface event. It does not create a new persona response for each state update, preventing duplicate response loops.

Nuance SDK capabilities were checked against installed package `@nuancelabs/js-sdk@0.37.1`, including its declarations and package source. The SDK exposes `createNuanceConversation`, `connect`/`disconnect`, lifecycle `onChange`, `onInterfaceEvent`, `onToolCall`, `append`, `sendInterfaceEvent`, `sendToolResult`, media tracks, and `maxSessionSeconds`. The SDK React hook does not expose all required interface event surfaces, so this adapter is intentional and React-compatible. Component cleanup disconnects the conversation and unsubscribes callbacks.

### Persona and structured communication (`persona.js`, `meeting-tools.js`)

The base prompt defines a direct, time-constrained executive and a concrete two-week pilot, but does not prescribe concern order. The model may challenge unsupported claims, ask one focused question at a time, acknowledge persuasive evidence, and push back on irrelevant or overlong responses. Five JSON-schema tools let the model report `raise_executive_objection`, `set_discussion_topic`, `begin_follow_up_discussion`, `request_closing_ask`, and `record_meeting_conclusion`. These use the token API’s `interface_setup.delegation.type = "responses"` with `responses.model = "default"` and tool schemas. Tool provenance is retained in the event source/type and tool call ID. Tool calls update the reducer; reducer updates do not automatically call the SDK. App-originated changes are sent only at their explicit UI command boundary.

Tool signals are observations of what the executive said or intends, not proof that the proposal succeeded. Concerns are recorded as open. The app records a conclusion signal separately from its final spoken transcript turn; completion requires both the closing-phase presenter turn and a subsequent complete assistant turn.

### Transcript and event integrity (`transcript.ts`, `types.ts`)

The assembler buffers user deltas and commits from `session.input_transcript.done`. It accumulates assistant `session.output_transcript.delta` fragments and commits on `session.output_audio.done`, preserving `completed`, `interrupted`, and `revised` reasons. Partial text can be shown separately but is not a completed transcript event. Completed turns carry stable run-scoped IDs, speaker, exact text, status, and optional replacement reference. Reducer de-duplicates event IDs and replaces a corrected turn only when a valid replacement reference is provided; the superseded event stays in the log with `supersededByTurnId` so a future evaluator can exclude it. Session termination clears pending fragments and later interface events are ignored. Starting a new meeting creates a new assembler/run namespace while preserving the selected objective/focus.

`MeetingEvent` records have a unique ID, timestamp, speaker, source, type, details, and optional actual text. Sources distinguish SDK observations, executive tool signals, presenter actions, and app-generated events. This record is designed as the evidence foundation for future assessment; it is not itself a score.

### Token service and hosting (`server.mjs`, `src/server/token-route.js`, `vite.config.js`)

`POST /api/nuance-token` keeps `NUANCE_API_KEY` in the Node environment and requests a fresh session token from Nuance. It returns the token and configuration warnings; it never returns the API key. The client checks warnings for missing meeting tools. Production hosting is a Render Node Web Service serving the built Vite app and token endpoint from one origin. Build is `npm ci && npm run build`; start is `npm start`; health endpoint is `/healthz`; the API key is a Render secret. This shape is already configured, but a real deployed host and voice session still need separate verification.

## Workflow diagrams

### Session and meeting lifecycle

```mermaid
stateDiagram-v2
  state "Connection lifecycle" as C {
    [*] --> ready
    ready --> connecting: Start
    connecting --> queued: SDK reports capacity queue
    queued --> connected: SDK connected
    connecting --> connected: SDK connected
    connecting --> failed: refusal / media / token error
    queued --> failed: capacity refusal
    connected --> disconnected: end / loss / service close
    failed --> ready: retry after reset
    disconnected --> ready: restart after reset
  }
  state "Meeting progression" as M {
    [*] --> setup
    setup --> initial_pitch: session.started
    initial_pitch --> executive_objections: structured objection
    initial_pitch --> follow_up_discussion: structured follow-up
    executive_objections --> follow_up_discussion: structured follow-up
    initial_pitch --> closing_ask: presenter or executive requests closing
    executive_objections --> closing_ask: presenter or executive requests closing
    follow_up_discussion --> closing_ask: presenter or executive requests closing
    closing_ask --> completed: presenter turn + conclusion signal + final executive turn
    setup --> incomplete: failed / early end
    initial_pitch --> incomplete: loss / early end / timeout
    executive_objections --> incomplete: loss / early end / timeout
    follow_up_discussion --> incomplete: loss / early end / timeout
    closing_ask --> incomplete: loss / early end / timeout
  }
```

### Bidirectional shared-state loop

```mermaid
sequenceDiagram
  actor Presenter
  participant UI as React UI
  participant R as useReducer state
  participant M as ConversationManager
  participant N as Nuance SDK/persona
  participant T as Transcript assembler
  Presenter->>UI: Change objective/focus or request closing
  UI->>R: Typed presenter action + event
  R-->>UI: Immediate visible state update
  UI->>M: Explicit command once
  M->>N: append concise context/instruction
  N-->>Presenter: Adaptive executive response
  N-->>M: Structured tool signal and transcript events
  M->>R: Validated concern/topic/phase signal
  M->>T: Transcript delta/completion
  T->>R: Exact completed turn + event provenance
  R-->>UI: Update phase, concerns, transcript, clock
```

### Start-to-restart workflow

```mermaid
flowchart TD
  A[Read pilot scenario and select objective] --> B[Press Start]
  B --> C[Reducer enters setup / connection connecting]
  C --> D[Same-origin token request]
  D --> E[Nuance connect and microphone permission]
  E -->|queued| F[Show queued; allow End]
  F --> E
  E -->|session.started| G[Initial pitch and executive opening]
  E -->|failure/refusal| H[Show actionable error; incomplete run]
  G --> I[Pitch, objections, follow-up, screen context sync]
  I --> J{Closing ask and time remaining?}
  J -->|continue| I
  J -->|close| K[Presenter states ask; executive final response]
  K --> L{Conclusion signal + completed executive turn?}
  L -->|yes| M[Completed]
  L -->|no, end/loss/timeout| N[Incomplete]
  M --> O[End transport]
  N --> O
  O --> P[Restart with clean run and fresh token]
```

## Reliability, timing, and recovery

The connection lifecycle is driven by SDK states/events, separate from meeting progression. Repeated Start is ignored during an active start/connection. `queued` is shown when the SDK reports it, and the user can end the attempt. Microphone denial, API/maintenance/capacity errors, missing required tools, connection loss, and disconnect failures receive actionable messages. A user interruption marks a partial assistant response interrupted and does not finish the meeting. The five-minute deadline starts at Start, including token, connection, and queue time. At 255 seconds, an unfinished conversation is incomplete and the final 45 seconds remain for results. On early completion, the clock continues to the same five-minute deadline. Restart starts a new five-minute experience, clears old handlers and transcript buffers, and requests a new token.

## Proposed next-milestone evaluation mechanism

Keep deterministic facts derived from reducer/event state separate from subjective rubric judgments. Proposed flow: a post-session model assessment receives only completed transcript turns plus a compact deterministic fact summary; it returns criterion judgments with cited event IDs and short quote candidates. A validator resolves IDs against the stored event log, checks speaker and exact quote substring against the corresponding completed turn, rejects fabricated or mismatched citations, and marks missing evidence `insufficient-evidence`. Outcomes such as session ended, phase reached, and concerns raised remain deterministic reducer facts and are not delegated to the model. Before implementing, verify which model/API endpoint and structured output mode are available in the deployment, and define rubric criteria. No scoring is implemented in this milestone.

## Testing and verification

- **Unit:** phase transition legality, distinct connection states, duplicate signal suppression, objective/focus and reset, timer anchors/limit, exact transcript reconstruction, partial/interrupted/corrected turns, and failure/error message mapping.
- **Integration with mocked SDK:** app commands become one-way persona context; tool calls update reducer state and are acknowledged once; transcript and lifecycle events update app; repeated starts, end/restart, queue, loss, refusal, and incomplete completion paths are checked.
- **Build/host:** `npm ci`, tests, TypeScript check, production build, then production server health/static/token endpoint smoke checks without printing credentials.
- **Real session:** separately verify microphone permission, executive audio, contextual adaptation, screen-to-persona update, transcript, interruption, end, and restart in a browser. Mocked tests are not evidence of live voice behavior.

## Folder structure

```text
nuance-live-takehome/
├── model-outputs/
│   ├── implementation-plan.md
│   └── tech-arch.md
└── hello/
    ├── package.json / package-lock.json
    ├── server.mjs
    ├── vite.config.js
    ├── src/
    │   ├── main.tsx
    │   ├── App.tsx                 # UI + useReducer owner
    │   ├── meeting-state.ts        # state, reducer, transition rules
    │   ├── types.ts                # phase, event, concern, signal, assessment types
    │   ├── conversation.ts         # Nuance adapter, lifecycle, context sync
    │   ├── transcript.ts           # exact turn reconstruction
    │   ├── persona.js / persona.d.ts
    │   ├── meeting-tools.js / meeting-tools.d.ts
    │   ├── style.css
    │   └── server/token-route.js   # secret-held token mint
    └── test/
        ├── conversation.test.js
        ├── meeting-state.test.js
        ├── transcript.test.js
        └── token-route.test.js
```

## Remaining risks

1. Tool-driven adaptation and transcript reconstruction need real-browser verification; tool schema acceptance and token minting alone do not prove voice behavior.
2. Real service transcript ordering, interruption reason payloads, and whether the executive reliably emits structured signals may vary; event handling is tested against installed types and mocks, with live validation still required.
3. The current concerns intentionally remain open because the app has no evidence-based resolution rule yet.
4. Render configuration and token route exist, but deployment, HTTPS microphone behavior, and production secret configuration remain operational verification items.
5. The production bundle is large because of the SDK; Vite currently reports a chunk-size warning. Consider code splitting only if load performance becomes a demonstrated problem.
