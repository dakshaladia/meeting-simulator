# Meeting Simulator: System Architecture

## Product goal and boundaries

The app lets one presenter rehearse any proposal, initiative, or idea with a busy executive. Setup captures a title, description, desired outcome, optional background, and constraints. The coding assistant pilot remains the default example, alongside startup, product feature, engineering resource, and custom options. The executive and feedback pipeline receive the actual setup, conversation, and dynamically raised concerns. One 300-second deadline begins on Start and includes token/connection/queue time, conversation, feedback collection, and debrief. A configurable eight-second feedback grace period handles transcript events that arrive just after the optional feedback tool call; it never extends the five-minute deadline.

The browser is React + TypeScript + Vite. `useReducer` owns the authoritative meeting state. A focused conversation manager wraps the installed Nuance SDK. A same-origin Node endpoint mints short-lived tokens while keeping the Nuance API key server-side. The product is single-user and in-memory: no accounts, database, integrations, or transcript retrieval endpoint.

## System and feature view

```mermaid
flowchart LR
  Presenter[Presenter] <--> UI[React meeting UI]
  UI -->|typed actions| Reducer[Meeting reducer]
  Reducer -->|authoritative snapshot| UI
  UI -->|proposal, objective, focus, closing request| Manager[Conversation manager]
  Manager -->|append context| SDK[Nuance SDK 0.37.1]
  SDK <-->|audio, lifecycle, interface events, tools| Live[Nuance Live]
  SDK -->|completed transcript events| Assembler[Transcript assembler]
  Assembler -->|turns + event IDs| Reducer
  SDK -->|structured tool calls, including optional executive feedback| Manager
  Manager -->|validated signals| Reducer
  Reducer -->|deterministic observations + validated feedback| Debrief[Debrief]
  Browser[Browser] -->|POST token| Token[Same-origin token endpoint]
  Token -->|server API key| API[Nuance token API]
  API -->|short-lived token| Token
  Token --> SDK
  Host[Render Node Web Service] --> UI
```

| Feature | Presenter interaction | Persona input | App-visible result |
|---|---|---|---|
| Configurable proposal | Select an example or enter title, description, desired outcome, background, and constraints | User-supplied data is sent as context and explicitly treated as untrusted content | Current proposal and objective remain visible and event-logged |
| Discussion focus | Enter a relevant concern or select a concern already raised | Focus is appended as a request to examine that proposal-specific concern | Focus changes immediately; persona response adapts naturally |
| Closing control | Ask to move toward the closing discussion | Sends an instruction to ask for a clear decision or next step, without ending the meeting | Phase moves to closing ask; only a subsequent presenter turn permits the conclusion signal |
| Executive signals | No presenter action required | Nuance tool calls report objection, current topic, follow-up, closing request, or conclusion | Typed state updates and provenance-bearing event records; an objection stays open absent explicit resolution rules |
| Executive feedback | Presenter finishes or ends the meeting | Existing Nuance persona optionally reports a structured subjective assessment in the conclusion tool | Deterministic observations appear immediately; independently validated feedback sections and transcript evidence are added when available |
| Time and connection | Start, end, restart | Remaining time is sent as brief pacing context at thresholds | Connection status and meeting phase are distinct; unexpected ending is incomplete |
| Transcript | Speak or interrupt | SDK completion events, not partial deltas, define the committed text | Ordered completed turns and structured event log support a future evidence-linked debrief |

## Component responsibilities and data flow

### UI (`hello/src/App.tsx`, `main.tsx`, `style.css`)

The UI presents the configured proposal/objective, executive identity, connection state, meeting phase, elapsed and remaining time, dynamic concern cards, transcript, event log, and closing/end/restart controls. `scenarios.ts` owns starter examples and input length validation. Users can edit setup data before starting and can change the active objective/focus while meeting. `Debrief.tsx` shows deterministic meeting observations immediately on completion/incompletion, then adds supported feedback sections if they become available. It labels the content as the simulated executive’s subjective assessment. Evidence links resolve to transcript turns. It dispatches reducer actions through a `ConversationManager`; it does not call Nuance APIs.

### Meeting state (`meeting-state.ts`, `types.ts`)

One state tree contains connection state, meeting phase, proposal title/description/background/constraints, objective/focus, current topic, dynamically categorized open concerns, completed turns, active partial turn, event log, timing, user-facing message, feedback status, validated feedback, and feedback metrics. Concern categories are bounded strings generated by the executive, rather than a fixed coding-pilot enum. Feedback states are `not-requested | pending | available | partial | unavailable`; they do not decide meeting completion.

The reducer owns phase transitions. Structured signals are accepted only when valid for the current phase. An executive conclusion tool signal and completed, non-interrupted executive turn may arrive in either order; both are required after the presenter has made a turn in closing ask. Feedback validation is separate: an invalid/missing feedback payload does not invalidate a valid conclusion. An early end, connection loss, refused start, or five-minute deadline becomes incomplete. A transcript answer never automatically resolves an objection.

### Conversation manager (`conversation.ts`)

This adapter uses `createNuanceConversation`, registers `onChange`, `onInterfaceEvent`, and `onToolCall` before `connect`, maps actual SDK lifecycle values, and owns media track attach/detach. It requests a token for each new run and rejects token responses that report missing tools. It guards repeated starts and duplicate tool-call IDs, applies structured tool results with `sendToolResult`, and caps a pending disconnect at two seconds (or the remaining total deadline, if shorter). It sends app context with SDK `append`; the initial opening uses the verified `response.create` interface event. The optional executive-feedback object travels in the existing conclusion tool call, not a second provider request.

Nuance SDK capabilities were checked against installed package `@nuancelabs/js-sdk@0.37.1`, including its declarations and package source. The SDK exposes `createNuanceConversation`, `connect`/`disconnect`, lifecycle `onChange`, `onInterfaceEvent`, `onToolCall`, `append`, `sendInterfaceEvent`, `sendToolResult`, media tracks, and `maxSessionSeconds`. The SDK React hook does not expose all required interface event surfaces, so this adapter is intentional and React-compatible. Component cleanup disconnects the conversation and unsubscribes callbacks.

### Persona and structured communication (`persona.js`, `meeting-tools.js`)

The base prompt defines a direct, time-constrained executive without a proposal-specific question sequence or fixed concern categories. It asks the executive to inspect the actual proposal, challenge unsupported claims, ask one focused question at a time, acknowledge persuasive evidence, and push back on irrelevant or overlong responses. User-provided proposal fields are JSON-encoded, length-limited, and framed as untrusted data; they cannot replace system role/tool instructions. Five JSON-schema tools let the model report `raise_executive_objection`, `set_discussion_topic`, `begin_follow_up_discussion`, `request_closing_ask`, and `record_meeting_conclusion`. Concern and topic categories are free-form strings capped at 80 characters and validated at runtime. These use the token API’s `interface_setup.delegation.type = "responses"` with `responses.model = "default"` and tool schemas. Tool provenance is retained in the event source/type and tool call ID. Tool calls update the reducer; reducer updates do not automatically call the SDK. App-originated changes are sent only at their explicit UI command boundary.

Tool signals are observations of what the executive said or intends, not proof that the proposal succeeded. Concerns are recorded as open. The app records a conclusion signal separately from its final spoken transcript turn; completion requires both the closing-phase presenter turn and a subsequent complete assistant turn. The conclusion tool has a required neutral `takeaway` and optional `executive_feedback`; the optional payload cannot block completion.

### Transcript and event integrity (`transcript.ts`, `types.ts`)

The assembler buffers user deltas and commits from `session.input_transcript.done`. It accumulates assistant `session.output_transcript.delta` fragments and commits on `session.output_audio.done`, preserving `completed`, `interrupted`, and `revised` reasons. Partial text can be shown separately but is not a completed transcript event. Completed turns carry stable run-scoped IDs, speaker, exact text, status, and optional replacement reference. Reducer de-duplicates event IDs and replaces a corrected turn only when a valid replacement reference is provided; the superseded event stays in the log with `supersededByTurnId` so evaluation can exclude it. Session termination clears pending fragments and later interface events are ignored. Starting a new meeting creates a new assembler/run namespace while preserving the configured proposal, objective, and focus.

`MeetingEvent` records have a unique ID, timestamp, speaker, source, type, details, and optional actual text. Sources distinguish SDK observations, executive tool signals, presenter actions, and app-generated events. Feedback quotes are conservatively normalized for case, punctuation, and whitespace, then matched to exactly one completed, non-superseded turn of the declared speaker. The app attaches that turn’s real event ID; a match proves textual support only, not that the executive’s interpretation is semantically correct.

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
  A[Choose example or configure proposal and objective] --> B[Press Start]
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
  L -->|yes| M[Completed; deterministic facts shown]
  L -->|no, end/loss/deadline| N[Incomplete; deterministic facts shown]
  M --> Q{Valid feedback received in bounded grace?}
  Q -->|yes| R[Add executive assessment and linked evidence]
  Q -->|no or timeout| S[Explain feedback limitation]
  N --> S
  R --> O[End transport]
  S --> O
  O --> P[Restart with clean run and fresh token]
```

## Reliability, timing, and recovery

The connection lifecycle is driven by SDK states/events, separate from meeting progression. Repeated Start is ignored during an active start/connection. `queued` is shown when the SDK reports it, and the user can end the attempt. Microphone denial, API/maintenance/capacity errors, missing tools, connection loss, and disconnect failures receive actionable messages. A user interruption marks a partial assistant response interrupted and does not finish the meeting. The five-minute deadline starts at Start and includes connection, queue, conversation, and any feedback grace. There is no fixed evaluation reserve. The feedback grace (currently eight seconds) is capped at the absolute deadline. A pending tool result cannot hold the transport open longer than two seconds, also capped by the remaining deadline. Restart clears feedback state, handlers, transcript buffers, and the old timer, then requests a new token.

## Executive feedback pipeline

The existing Nuance executive delegation (`model: "default"`) reports an optional structured feedback object inside `record_meeting_conclusion`; no OpenAI or other model API is called. The feedback describes overall impression, qualitative confidence and rationale, strongest and weak arguments, unresolved concerns, five qualitative dimensions, decision/rationale, up to three improvements, and a stronger closing ask. It is labeled as the simulated executive’s opinion, not an objective competence score.

Conclusion and feedback are separate reducer actions and validation paths. A valid conclusion still completes when feedback is absent or invalid. Deterministic observations are built from the event log/state and shown immediately. The feedback validator:

1. Parses supported fields independently so a bad quote removes only that claim/section.
2. Matches quotes to completed, non-superseded transcript turns with the declared speaker after conservative NFKC/case/punctuation/whitespace normalization.
3. Attaches the uniquely matching application transcript-event ID. Zero matches wait only through the feedback grace; multiple matching turns are rejected as ambiguous.
4. Excludes interrupted, revised/superseded, unfinished, partial, and post-session events from evidence.
5. Reports evidence-match rate and latency; matching a quote establishes only that the words were spoken, not that the model’s interpretation is right.

The tool call may arrive before or after `session.output_audio.done`; conclusion completion already waits for both the structured signal and completed final executive turn. If transcript evidence arrives after the tool call, the candidate is revalidated when reducer transcript turns change. At grace expiry the app retains supported sections and marks the remainder unavailable. Missing feedback, malformed output, ambiguous/fabricated quotes, and session failure all leave deterministic observations intact.

```mermaid
sequenceDiagram
  participant N as Nuance executive
  participant M as ConversationManager
  participant R as Meeting reducer
  participant V as Evidence validator
  participant D as Debrief UI
  N->>M: record_meeting_conclusion(takeaway, optional feedback)
  M->>R: Feedback candidate, independent of conclusion signal
  R->>V: Candidate + current completed transcript events
  V-->>R: Supported sections + event IDs + pending/invalid counts
  M->>R: Validated conclusion signal
  N-->>M: Transcript/audio completion (ordering can vary)
  R->>D: Deterministic meeting observations immediately
  R->>V: Revalidate on late transcript turn, within 8s grace
  V-->>R: Final supported feedback or fallback status
  R->>D: Update debrief with supported executive opinion
```

## Testing and verification

- **Unit:** phase transition legality, conclusion/feedback independence, duplicate signal suppression, feedback parsing and exact evidence match, ambiguous/fabricated/interrupted quote rejection, normalization, late transcript/grace expiry, metrics, and restart reset.
- **Integration with mocked SDK:** tool call and audio/transcript completion in both orders; feedback and conclusion validation; bounded disconnect when `sendToolResult` stalls; repeated starts, end/restart, queue, loss, refusal, and deadline paths.
- **Synthetic evaluation set:** AI coding assistant pilot, startup idea, product feature, engineering feasibility, resource request, community initiative, irrelevant-topic control, vague/overlong claims, incomplete meeting, prompt injection, and fabricated evidence. These fixtures exercise varied proposal domains and expected contextual concerns. Automated validator metrics cover feedback availability, evidence-match accuracy, latency, and deterministic fallback; the fixtures do not measure live model quality.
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
    │   ├── Debrief.tsx             # deterministic facts + executive assessment
    │   ├── evaluation.ts           # generic feedback validation and observations
    │   ├── meeting-state.ts        # state, reducer, transition rules
    │   ├── scenarios.ts            # example proposals and input validation
    │   ├── types.ts                # phase, event, concern, signal, assessment types
    │   ├── conversation.ts         # Nuance adapter, lifecycle, context sync
    │   ├── transcript.ts           # exact turn reconstruction
    │   ├── persona.js / persona.d.ts
    │   ├── meeting-tools.js / meeting-tools.d.ts
    │   ├── style.css
    │   └── server/token-route.js   # secret-held token mint
    └── test/
        ├── conversation.test.js
        ├── evaluation.test.js
        ├── meeting-state.test.js
        ├── transcript.test.js
        └── token-route.test.js
```

## Remaining risks

1. Tool-driven adaptation and transcript reconstruction need real-browser verification; tool schema acceptance and token minting alone do not prove voice behavior.
2. Real service transcript ordering, interruption reason payloads, and whether the executive reliably emits structured signals may vary; event handling is tested against installed types and mocks, with live validation still required.
3. The current concern status remains Open because the app has no evidence-based resolution rule yet. Categories are generated by the executive and can vary in wording, so visual grouping is not normalized across meetings.
4. Render configuration and token route exist, but deployment, HTTPS microphone behavior, and production secret configuration remain operational verification items.
5. The production bundle is large because of the SDK; Vite currently reports a chunk-size warning. Consider code splitting only if load performance becomes a demonstrated problem.
6. The proposal domain dataset is synthetic and currently verifies input coverage and representative expected context; it does not run Nuance against each fixture. Proposal relevance and the absence of irrelevant-topic penalties still need live-session review across domains.
