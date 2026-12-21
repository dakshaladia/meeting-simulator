import test from "node:test";
import assert from "node:assert/strict";
import { ApiError, MediaAccessError } from "@nuancelabs/js-sdk";
import { ConversationManager, friendlyError } from "../src/conversation.ts";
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
  assert.ok(instances[0].calls.some((call) => call.kind === "instructions" && call.content.includes("safe, limited pilot scope")));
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
  assert.equal(state.phase, "closing-ask");
  instances[0].interfaceEvents[0](userTurn("Approve four engineers for two weeks, with a Friday review.", "closing-user-1"));
  assert.equal(state.closingUserTurnCount, 1);
  await instances[0].toolHandler({ callId: "tool-conclude-1", name: "record_meeting_conclusion", arguments: { takeaway: "The presenter requested a scoped pilot decision." } });
  assert.equal(state.phase, "closing-ask", "tool signal waits for final spoken response");
  instances[0].interfaceEvents[0]({ type: "session.output_transcript.delta", delta: "I can support the scoped review." });
  instances[0].interfaceEvents[0]({ type: "session.output_audio.done", reason: "completed", event_id: "closing-exec-1" });
  assert.equal(state.phase, "completed");
  assert.equal(state.concerns[0].status, "open");
  await manager.end();
  assert.equal(state.phase, "completed", "transport ending does not undo meeting completion");
  await manager.start();
  assert.equal(instances.length, 2);
  assert.equal(state.phase, "initial-pitch");
  assert.equal(state.eventLog.some((event) => event.type === "executive-objection-raised"), false, "new run has a clean event log");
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
  instances[0].changes[0]({ type: "session-ended", reason: "connection-lost", endReason: "connection_lost" });
  assert.equal(state.phase, "incomplete");
  assert.match(state.message, /incomplete/i);
  await manager.start();
  assert.ok(instances[0].calls.includes("disconnect"));
  assert.equal(instances.length, 2);
  assert.equal(state.phase, "initial-pitch");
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
