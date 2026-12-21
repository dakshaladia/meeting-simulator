# Manual voice validation guide

This guide validates the real Nuance voice experience. Automated tests use mocked SDK events and do not establish that microphone capture, live audio, persona adaptation, or transcript delivery works.

The five-minute experience clock starts at **Start**, including token acquisition, connection, and capacity queueing. Up to 4:15 is available for connection and conversation; the final 45 seconds are held for evaluation/final results. A slow or queued start reduces conversation time rather than extending the deadline.

## Start locally

From the repository root:

```bash
cd hello
npm ci
cp .env.example .env
```

Edit `hello/.env` and set the required variable:

```dotenv
NUANCE_API_KEY=your_Nuance_API_key
```

Use the API key from the Nuance developer project. Keep it only in `.env` (which must remain untracked) or the hosting provider’s secret environment. Never paste it into browser code, the browser console, a screenshot, or a bug report.

Start the app:

```bash
npm run dev
```

Open the localhost URL printed by Vite. The development diagnostics panel appears at the bottom of the page only in the Vite development build. Leave the dev server running during a test. No camera is requested; microphone access begins only after **Start meeting**.

To stop the server, press `Ctrl-C` in its terminal. For the production-shaped local server instead, run `npm run build` then `npm start`; the dev-only diagnostics panel is intentionally absent from that build.

## What the interface should show

- Before Start: connection **Ready**, meeting phase **Setup**, the two-week pilot proposal and objective controls, empty transcript and concerns.
- After session starts: connection **Connected**, phase **Initial pitch**, and Alex gives a concise opening invitation.
- While speaking: partial speech may appear with “Listening…”; a turn is committed only when a completed transcript event arrives.
- After structured executive tool calls: the event log and diagnostics show the signal; phase/topic/concerns update. Concerns are shown as **Open** and are not auto-resolved by the user’s answer.
- After a user end or connection loss before a valid conclusion: phase **Incomplete**, with a restart available. A transport disconnect alone does not mean the meeting succeeded.

## Conversation scenarios

Use your own natural wording; the example replies are prompts, not a script. The executive should ask one focused follow-up at a time and react to the substance of the answer. Tool calls can vary in order or may be absent if the model does not emit one; inspect what actually happened rather than assuming the expected call occurred.

### 1. Productivity claim with weak evidence

**Start objective:** “Decide whether to authorize the pilot.”

**Pitch:** “I want to run a two-week pilot of an AI coding assistant with four engineers. I expect coding speed to improve by 30 percent, so I’d like approval today.”

**If Alex challenges the evidence:** “That 30 percent is a vendor claim, not our result. We can compare pull request cycle time and completed work against the previous two weeks, while tracking review rework and defects.”

**Then make the claim less certain:** “I don’t have a controlled baseline yet. I can provide the team’s recent cycle-time distribution before we start, and we can treat the pilot as inconclusive if the sample is too small.”

**Expected behavior:** Alex should question the unsupported uplift, ask what baseline and quality guardrail make the test credible, and acknowledge the correction when you distinguish a vendor claim from measured evidence. Follow-up questions should reflect your caveats instead of repeating a fixed productivity question.

**Expected app/tool evidence:** an executive objection may arrive via `raise_executive_objection` with `area: "productivity"` or `"success-criteria"`; `set_discussion_topic` may update the current topic; `begin_follow_up_discussion` may move the phase to follow-up. A concern should stay Open after your answer. Transcript turns should preserve the claim and correction as spoken.

### 2. Change the objective and test security adaptation

During an active meeting, change **Meeting objective** to “Agree a safe, limited pilot scope”, then set **Ask Alex to examine next** to “Security”.

**Explain the scope:** “The assistant would access a small, approved repository set. We can exclude secrets and sensitive repositories, require normal code review, and use the vendor’s enterprise data-retention controls—but I need security to confirm those controls before we enable access.”

**If asked for specifics:** “I don’t know the retention period yet. I’ll bring the vendor’s written policy and have security approve the configuration before any engineer uses it.”

**Expected behavior:** Alex should shift to data access, retention, code exposure, or approval boundaries. It should treat unknown retention as unresolved and ask for evidence or a concrete gate, rather than claiming that the scope is already secure. It should not continue pushing productivity if the new objective and focus have changed the meeting.

**Expected app/tool evidence:** the diagnostics panel should show two outbound `persona-context` records for objective/focus with no token fields. The event log should contain `objective-changed` and `focus-changed`; the UI should reflect them immediately. A structured `raise_executive_objection` with `area: "security"` or `set_discussion_topic` may update the concern/topic cards. A spoken answer alone should not change concern status.

### 3. Cost and success criteria, interruption, then a clear close

Pitch a bounded cost and measurement plan: “We would cap this at four seats for two weeks. I’ll confirm the license cost before activation. Success means a measurable improvement in pull request cycle time with no increase in escaped defects or review rework; if we cannot collect enough comparable work, we stop without expanding.”

If Alex begins a long response, interrupt naturally with a concise clarification, for example: “The cost cap is four seats for two weeks; I’m asking for approval to run that bounded test.” Wait for Alex to respond.

Then choose **Move to closing ask** and say: “Please approve four engineers for two weeks, with a spend cap of [your confirmed amount], security approval before access, and a review on [date]. If those guardrails are acceptable, can we start?” Do not invent a real amount or approval if you do not have one; state that it is pending if needed.

**Expected behavior:** Alex should challenge an unconfirmed cost or vague measurement, recognize the bounded design if adequately supported, and request or respond to a specific decision/next step. The button first reports request delivery; the app enters **Closing ask** only when Alex confirms it through `request_closing_ask`. Completion requires a presenter turn in the confirmed closing phase, a structured conclusion signal, and a completed non-interrupted executive response. Those final two events may arrive in either order. If any is missing, end remains Incomplete.

**Expected app/tool evidence:** `raise_executive_objection` may identify `cost` or `success-criteria`; `begin_follow_up_discussion` and/or `set_discussion_topic` may occur. The button sends an outbound closing instruction; the executive may call `request_closing_ask` if it independently asks to close. A final `record_meeting_conclusion` should be followed by Alex’s completed transcript turn before the app reaches Completed. Interruption should not itself end the session; if the SDK emits an interrupted completion, it should be marked interrupted and must not satisfy the final-response rule.

## Inspecting events and logs

1. Keep **Meeting event log** open to inspect reducer-facing events, including `connection-state-changed`, `session-started`, `transcript-turn-completed`, presenter changes, executive signals, and ending/completion events.
2. Keep **Development diagnostics** open to inspect incoming SDK event names and safe metadata, outbound context text, executive tool name/arguments, tool acknowledgements, and application state snapshots. The panel keeps the most recent 250 entries and has a Clear button. Raw transcript text from SDK event payloads is omitted there; completed transcript text is visible in the normal transcript UI.
3. Open browser developer tools → **Console** to look for uncaught errors or media playback/autoplay errors. Do not paste tokens or credentials into the console.
4. In **Network**, you may inspect the `/api/nuance-token` request’s status and timing only. Its response body contains a short-lived session token: do not open, copy, screenshot, or share the response body. The panel does not record token endpoint payloads.
5. In the terminal, check Vite/server errors and Nuance token configuration warnings. Never share `.env`, token values, authorization headers, or unredacted request/response bodies. For a useful issue report, include browser/OS, approximate time, scenario number, visible phase/status, event types and tool names, and the sanitized error message.

The diagnostic panel is local-development-only (`import.meta.env.DEV`). It records event IDs and limited metadata, but no token response; interface transcript payload text is reduced to a character count. Structured tool arguments can include meeting content, so treat diagnostic screenshots as private and redact them before sharing.

## Manual checklist

- [ ] App loads while idle without requesting microphone access or minting a session token.
- [ ] Start prompts for microphone permission; Allow leads to Connecting then Connected and an audible Alex opening.
- [ ] Deny microphone permission in a separate attempt. UI reports microphone access is needed and offers a clean retry after permission is corrected.
- [ ] Repeated Start clicks do not create duplicate sessions or repeated token requests.
- [ ] Speak a pitch and confirm partial text is visually distinct; completed user and Alex turns appear once, in order, with the words actually spoken.
- [ ] Interrupt Alex while it is speaking. Confirm the session remains connected and any emitted interruption is not falsely marked as a completed final conclusion.
- [ ] Change objective and focus during the meeting. Confirm immediate UI/event-log changes, one corresponding outbound context entry each, and a relevant adaptive response from Alex.
- [ ] Confirm executive concerns and current topic update only when supported by structured tool calls; user answers do not silently close concerns.
- [ ] Use **Move to closing ask** and verify Sending → Delivered → Alex confirmed. A failed send leaves the phase unchanged and exposes Retry.
- [ ] State a specific ask and verify the app does not complete before Alex’s final completed response and conclusion signal, in either event order.
- [ ] End early in another run. Confirm the phase is Incomplete, not Completed.
- [ ] Start a new meeting. Confirm prior transcript/concerns/events are cleared, chosen objective/focus are retained, and a new session/token request occurs.
- [ ] Check that the session time limit ends the run as Incomplete if the valid completion conditions were not met.
- [ ] Confirm connection/queue time uses the same clock, the conversation stops with 45 seconds reserved, and the overall timer reaches 00:00 at five minutes.
- [ ] Check browser Console for errors and confirm no credential or token value appears in diagnostics or the app UI.

## Report results

For each issue, share the scenario, what you said or clicked, expected versus actual response, visible connection/meeting phase, relevant event types/tool names, and any sanitized console error. Please do not share API keys, session tokens, authorization headers, or token response bodies.
