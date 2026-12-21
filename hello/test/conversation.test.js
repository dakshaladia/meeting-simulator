import test from "node:test";
import assert from "node:assert/strict";
import { ApiError, MediaAccessError } from "@nuancelabs/js-sdk";
import { ConversationManager, TOOL_CALL_END_TIMEOUT_MS, friendlyError } from "../src/conversation.ts";
import { INITIAL_STATE, meetingReducer } from "../src/meeting-state.ts";

function fakeFactory(instances) {
  return () => {
    const c = {
      state: "idle", changes: [], interfaceEvents: [], calls: [], toolHandler: null,
      onChange(fn) { this.changes.push(fn); return () => {}; },
      onInterfaceEvent(fn) { this.interfaceEvents.push(fn); return () => {}; },
      onToolCall(fn) { this.toolHandler = fn; return () => {}; },
      async connect() {
        this.calls.push("connect"); this.state = "connected";
        this.changes.forEach((fn) => fn({ type: "state-changed", state: "connected" }));
        this.interfaceEvents.forEach((fn) => fn({ type: "session.started" }));
      },
      async append(kind, content) { this.calls.push({ kind, content }); },
      async sendInterfaceEvent(event) { this.calls.push(event); },
      async sendToolResult(callId, result) { this.calls.push({ callId, result }); },
      async disconnect() { this.calls.push("disconnect"); this.state = "disconnected"; this.changes.forEach((fn) => fn({ type: "state-changed", state: "disconnected" })); },
    };
    instances.push(c);
    return c;
  };
}

const userTurn = (text, id) => ({ type: "session.input_transcript.done", transcript: text, event_id: id });

test("app changes sync to persona and structured persona tools update meeting state", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  await manager.start();
  assert.equal(state.phase, "initial-pitch");
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(instances[0].calls.some((call) => call?.type === "response.create"));
  await manager.start();
  assert.equal(instances.length, 1, "repeat Start while connected is ignored");

  assert.equal(await manager.changeObjective("safe-scope"), true);
  assert.equal(await manager.changeFocus("security"), true);
  assert.ok(instances[0].calls.some((call) => call.kind === "instructions" && call.content.includes('"safe-scope"')));
  assert.ok(instances[0].calls.some((call) => call.kind === "instructions" && call.content.includes("security")));

  await instances[0].toolHandler({ callId: "tool-objection-1", name: "raise_executive_objection", arguments: { area: "security", concern: "The code handling policy is unclear" } });
  assert.equal(state.phase, "executive-objections");
  assert.equal(state.concerns[0].status, "open");
  assert.equal(state.eventLog.at(-1).source, "executive-tool");
  assert.ok(instances[0].calls.some((call) => call.callId === "tool-objection-1" && call.result.accepted));

  await instances[0].toolHandler({ callId: "tool-follow-1", name: "begin_follow_up_discussion", arguments: {} });
  assert.equal(state.phase, "follow-up-discussion");
  assert.equal(state.concerns[0].status, "open");

  assert.equal(await manager.requestClosing(), true);
  assert.equal(state.phase, "follow-up-discussion", "a presenter request does not confirm the meeting phase");
  assert.equal(state.closingSync, "delivered");
  assert.equal(await manager.requestClosing(), false, "a successfully delivered request is not sent twice");
  await instances[0].toolHandler({ callId: "tool-closing-confirm", name: "request_closing_ask", arguments: {} });
  assert.equal(state.phase, "closing-ask", "the executive tool confirms the phase");
  assert.equal(state.closingSync, "confirmed");
  instances[0].interfaceEvents[0](userTurn("Approve four engineers for two weeks, with a Friday review.", "closing-user-1"));
  assert.equal(state.closingUserTurnCount, 1);
  instances[0].interfaceEvents[0]({ type: "session.output_transcript.delta", delta: "I can support the scoped review." });
  instances[0].interfaceEvents[0]({ type: "session.output_audio.done", reason: "completed", event_id: "closing-exec-1" });
  assert.equal(state.phase, "closing-ask", "the completed final turn waits for the structured conclusion signal");
  await instances[0].toolHandler({ callId: "tool-conclude-1", name: "record_meeting_conclusion", arguments: { takeaway: "The presenter requested a scoped pilot decision." } });
  assert.equal(state.phase, "completed");
  assert.equal(state.concerns[0].status, "open");
  await manager.end();
  assert.ok(instances[0].calls.includes("disconnect"), "completed meeting closes the active SDK conversation cleanly");
  assert.equal(state.connection, "disconnected");
  assert.equal(state.phase, "completed", "transport ending does not undo meeting completion");
  await manager.start();
  assert.equal(instances.length, 2);
  assert.equal(state.phase, "initial-pitch");
  assert.equal(state.eventLog.some((event) => event.type === "executive-objection-raised"), false, "new run has a clean event log");
  manager.dispose();
});

test("custom proposal context is synchronized at Start and persona concerns use arbitrary categories", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  const proposal = {
    title: "Library evening access",
    description: "Open an existing room for evening study sessions.",
    objective: "Approve a small access and demand validation phase.",
    background: "Students requested a quiet place after classes.",
    constraints: "Use current staff and cap the initial budget.",
  };
  await manager.start(proposal);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(state.proposalTitle, proposal.title);
  assert.equal(state.proposalContext, proposal.description);
  assert.ok(instances[0].calls.some((call) => call.kind === "thinking" && call.content.includes('"desiredOutcome":"Approve a small access and demand validation phase."')));
  assert.ok(instances[0].calls.some((call) => call?.type === "response.create" && call.response.instructions.includes("Library evening access")));
  await instances[0].toolHandler({ callId: "custom-topic", name: "raise_executive_objection", arguments: { area: "community demand", concern: "How many residents need evening access?" } });
  assert.equal(state.concerns[0].area, "community demand");
  assert.equal(state.concerns[0].status, "open");
  manager.dispose();
});

test("closing and conclusion signals are phase-guarded; premature completion is rejected", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  await manager.start();
  await instances[0].toolHandler({ callId: "too-early", name: "record_meeting_conclusion", arguments: { takeaway: "Approved" } });
  assert.equal(state.phase, "initial-pitch");
  assert.equal(state.eventLog.some((event) => event.type === "conclusion-signalled"), false);
  assert.ok(instances[0].calls.some((call) => call.callId === "too-early" && call.result.error));
  manager.dispose();
});

test("connection loss is incomplete and a restart closes the previous transport first", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  await manager.start();
  instances[0].interfaceEvents[0]({ type: "session.input_transcript.delta", delta: "unfinished partial", event_id: "lost-partial" });
  assert.equal(state.activeTurn.text, "unfinished partial");
  instances[0].changes[0]({ type: "session-ended", reason: "connection-lost", endReason: "connection_lost" });
  assert.equal(state.phase, "incomplete");
  assert.match(state.message, /incomplete/i);
  assert.equal(state.activeTurn, null);
  instances[0].interfaceEvents[0](userTurn("Late transcript after disconnect", "late-user-turn"));
  assert.equal(state.turns.length, 0, "events after end are ignored");
  await manager.start();
  assert.ok(instances[0].calls.includes("disconnect"));
  assert.equal(instances.length, 2);
  assert.equal(state.phase, "initial-pitch");
  instances[0].interfaceEvents[0](userTurn("Old-session event after restart", "old-run-late-turn"));
  assert.equal(state.turns.length, 0, "a previous session cannot write into the new transcript");
  manager.dispose();
});

test("rejected SDK connection produces an incomplete meeting", async () => {
  let state = INITIAL_STATE;
  const failedFactory = () => ({ state: "idle", onChange() {}, onInterfaceEvent() {}, onToolCall() {}, async connect() { throw new Error("network down"); }, async disconnect() {} });
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, failedFactory);
  manager.activate();
  await manager.start();
  assert.equal(state.phase, "incomplete");
  assert.match(state.message, /connection/i);
  manager.dispose();
});

test("microphone denial and capacity refusal show actionable, non-secret recovery messages", () => {
  const microphone = new MediaAccessError(new Error("permission denied"), "microphone");
  assert.match(friendlyError(microphone), /microphone access/i);
  const capacity = new ApiError(503, "internal service detail");
  assert.match(friendlyError(capacity), /service is busy/i);
  assert.doesNotMatch(friendlyError(capacity), /internal service detail/i);
});

test("time-limit ending never records a successful meeting", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  await manager.start();
  await manager.end("time-limit");
  assert.equal(state.connection, "disconnected");
  assert.equal(state.phase, "incomplete");
  assert.match(state.message, /incomplete/i);
  manager.dispose();
});

test("development diagnostics capture context, SDK event metadata, and tool calls without token values", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const diagnostics = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances), (entry) => diagnostics.push(entry));
  manager.activate();
  await manager.start();
  await manager.changeFocus("cost");
  instances[0].interfaceEvents[0]({ type: "session.output_transcript.delta", delta: "A private transcript segment", event_id: "diag-event-1" });
  await instances[0].toolHandler({ callId: "diag-call", name: "raise_executive_objection", arguments: { area: "cost", concern: "What is the capped spend?", access_token: "secret-token-value" } });
  assert.ok(diagnostics.some((entry) => entry.category === "persona-context" && JSON.stringify(entry).includes("cost")));
  assert.ok(diagnostics.some((entry) => entry.category === "sdk-interface" && entry.details.eventId === "diag-event-1"));
  assert.ok(diagnostics.some((entry) => entry.category === "persona-tool-call"));
  const dump = JSON.stringify(diagnostics);
  assert.doesNotMatch(dump, /secret-token-value|A private transcript segment/);
  const toolDiagnostic = diagnostics.find((entry) => entry.category === "persona-tool-call");
  assert.equal(toolDiagnostic.details.arguments.access_token, "[redacted]");
  manager.dispose();
});

test("closing sync failure leaves phase unchanged and a later retry can deliver", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  await manager.start();
  await manager.changeFocus("cost");
  let failNext = true;
  const append = instances[0].append.bind(instances[0]);
  instances[0].append = async (...args) => {
    if (failNext && args[0] === "instructions") { failNext = false; throw new Error("send failed"); }
    return append(...args);
  };
  assert.equal(await manager.requestClosing(), false);
  assert.equal(state.phase, "initial-pitch");
  assert.equal(state.closingSync, "failed");
  assert.match(state.message, /retry/i);
  assert.equal(await manager.requestClosing(), true);
  assert.equal(state.phase, "initial-pitch");
  assert.equal(state.closingSync, "delivered");
  manager.dispose();
});

test("repeated clicks during an in-flight closing sync enqueue one request", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  await manager.start();
  await manager.changeFocus("cost");
  let finishAppend;
  let closingAppends = 0;
  const append = instances[0].append.bind(instances[0]);
  instances[0].append = (...args) => {
    if (args[0] === "instructions" && String(args[1]).includes("asks to move toward the closing discussion")) {
      closingAppends += 1;
      return new Promise((resolve) => { finishAppend = () => { append(...args).then(resolve); }; });
    }
    return append(...args);
  };
  const first = manager.requestClosing();
  assert.equal(await manager.requestClosing(), false);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(state.closingSync, "sending");
  assert.equal(closingAppends, 1);
  finishAppend();
  assert.equal(await first, true);
  assert.equal(state.closingSync, "delivered");
  manager.dispose();
});

test("connection loss during closing sync is visible and does not confirm closing phase", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  await manager.start();
  await manager.changeFocus("cost");
  let rejectAppend;
  const append = instances[0].append.bind(instances[0]);
  instances[0].append = (...args) => String(args[1]).includes("asks to move toward the closing discussion")
    ? new Promise((_, reject) => { rejectAppend = reject; })
    : append(...args);
  const request = manager.requestClosing();
  await new Promise((resolve) => setImmediate(resolve));
  instances[0].state = "disconnected";
  instances[0].changes[0]({ type: "session-ended", reason: "connection-lost", endReason: "connection_lost" });
  rejectAppend(new Error("connection closed"));
  assert.equal(await request, false);
  assert.equal(state.phase, "incomplete");
  assert.equal(state.closingSync, "failed");
  assert.match(state.message, /connection ended/i);
  manager.dispose();
});

test("rapid objective and focus changes are sent in call order and finish on the latest context", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  await manager.start();
  await new Promise((resolve) => setImmediate(resolve));
  const sends = [];
  let releaseFirst;
  const append = instances[0].append.bind(instances[0]);
  instances[0].append = (...args) => {
    if (args[0] === "instructions") {
      sends.push(args[1]);
      if (sends.length === 1) return new Promise((resolve) => { releaseFirst = () => append(...args).then(resolve); });
    }
    return append(...args);
  };
  const objective = manager.changeObjective("safe-scope");
  const focus = manager.changeFocus("security");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(sends.length, 1);
  releaseFirst();
  assert.equal(await objective, true);
  assert.equal(await focus, true);
  assert.equal(sends.length, 2);
  assert.match(sends[0], /"safe-scope"/);
  assert.match(sends[1], /security/);
  assert.equal(state.objective, "safe-scope");
  assert.equal(state.focus, "security");
  manager.dispose();
});

test("completion defers disconnect until the final conclusion tool is acknowledged", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  await manager.start();
  await manager.requestClosing();
  await instances[0].toolHandler({ callId: "close-confirmation", name: "request_closing_ask", arguments: {} });
  instances[0].interfaceEvents[0](userTurn("Approve the scoped pilot for two weeks.", "close-user"));
  instances[0].interfaceEvents[0]({ type: "session.output_transcript.delta", delta: "I support the review." });
  instances[0].interfaceEvents[0]({ type: "session.output_audio.done", reason: "completed", event_id: "close-final" });

  let acknowledge;
  instances[0].sendToolResult = (callId, result) => {
    instances[0].calls.push({ callId, result });
    return new Promise((resolve) => { acknowledge = resolve; });
  };
  const toolCall = instances[0].toolHandler({ callId: "close-conclusion", name: "record_meeting_conclusion", arguments: { takeaway: "The presenter requested a scoped pilot." } });
  assert.equal(state.phase, "completed");
  await manager.end();
  assert.equal(instances[0].calls.includes("disconnect"), false, "disconnect waits for tool acknowledgement");
  acknowledge();
  await toolCall;
  assert.ok(instances[0].calls.includes("disconnect"));
  assert.equal(state.connection, "disconnected");
  manager.dispose();
});

test("feedback tool can arrive before final transcript and does not change conclusion validity", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  await manager.start();
  await manager.requestClosing();
  await instances[0].toolHandler({ callId: "feedback-close-phase", name: "request_closing_ask", arguments: {} });
  instances[0].interfaceEvents[0](userTurn("Approve a limited two-week pilot and return with measured results.", "presenter-close"));
  const draft = { overallImpression: { text: "The request is bounded.", evidence: [{ speaker: "presenter", quote: "Approve a limited two-week pilot" }] } };
  await instances[0].toolHandler({ callId: "conclusion-with-feedback", name: "record_meeting_conclusion", arguments: { takeaway: "A scoped proposal was made.", executive_feedback: draft } });
  assert.equal(state.feedback.status, "partial");
  assert.equal(state.phase, "closing-ask", "feedback arrival does not stand in for completed executive audio");
  instances[0].interfaceEvents[0]({ type: "session.output_transcript.delta", delta: "I can support a scoped review." });
  instances[0].interfaceEvents[0]({ type: "session.output_audio.done", reason: "completed", event_id: "feedback-final-audio" });
  assert.equal(state.phase, "completed");
  assert.equal(state.feedback.status, "partial");
  assert.equal(state.feedback.assessment.overallImpression.evidence[0].turnId, state.turns.find((entry) => entry.text.startsWith("Approve a limited")).id);
  assert.ok(state.eventLog.some((entry) => entry.id === state.feedback.assessment.overallImpression.evidence[0].eventId));
  manager.dispose();
});

test("a stuck tool acknowledgement cannot prevent bounded disconnect", async () => {
  let state = INITIAL_STATE;
  const instances = [];
  const manager = new ConversationManager((action) => { state = meetingReducer(state, action); }, () => state, fakeFactory(instances));
  manager.activate();
  await manager.start();
  let leavePending;
  instances[0].sendToolResult = (callId, result) => {
    instances[0].calls.push({ callId, result });
    return new Promise((resolve) => { leavePending = resolve; });
  };
  void instances[0].toolHandler({ callId: "stuck-tool", name: "begin_follow_up_discussion", arguments: {} });
  assert.equal(state.phase, "follow-up-discussion");
  void manager.end();
  await new Promise((resolve) => setTimeout(resolve, TOOL_CALL_END_TIMEOUT_MS + 100));
  assert.ok(instances[0].calls.includes("disconnect"));
  assert.equal(state.connection, "disconnected");
  leavePending?.();
  manager.dispose();
});
